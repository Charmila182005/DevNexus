const test = require("node:test");
const assert = require("node:assert/strict");
const Bug = require("../src/models/Bug");
const MonitoredEndpoint = require("../src/models/MonitoredEndpoint");
const MonitorCheck = require("../src/models/MonitorCheck");
const Project = require("../src/models/Project");
const Task = require("../src/models/Task");
const projectHealthService = require("../src/services/projectHealth");
const {
  getProjectHealth,
  listProjectHealth,
  projectAccessFilter,
} = require("../src/controllers/projectHealthController");
const authenticate = require("../src/middleware/authenticate");
const projectRoutes = require("../src/routes/projectRoutes");

const TEST_PROJECT_ID = "64b000000000000000000001";

function makeHealthInput(overrides = {}) {
  return {
    projectId: TEST_PROJECT_ID,
    taskStats: { totalTasks: 10, completedTasks: 8 },
    bugStatusSeverityCounts: [],
    activeEndpointCount: 1,
    endpointCheckCounts: [{ totalChecks: 100, successfulChecks: 90 }],
    calculatedAt: new Date("2026-12-18T00:00:00.000Z"),
    ...overrides,
  };
}

function makeResponse() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("calculates task, unresolved bug, and equal-endpoint availability scores", () => {
  const health = projectHealthService.calculateHealthFromStats(
    makeHealthInput({
      taskStats: { totalTasks: 10, completedTasks: 8 },
      bugStatusSeverityCounts: [
        { status: "Open", severity: "High", count: 1 },
        { status: "In Progress", severity: "Medium", count: 2 },
        { status: "Resolved", severity: "Critical", count: 3 },
        { status: "Closed", severity: "Low", count: 4 },
      ],
      activeEndpointCount: 2,
      endpointCheckCounts: [
        { totalChecks: 1, successfulChecks: 1 },
        { totalChecks: 9, successfulChecks: 8 },
      ],
    })
  );

  assert.equal(health.formulaVersion, "health-v1");
  assert.equal(health.components.tasks.score, 80);
  assert.equal(health.components.tasks.sampleCount, 10);
  assert.equal(health.components.bugs.score, 82);
  assert.equal(health.components.bugs.sampleCount, 10);
  assert.equal(health.components.bugs.unresolvedCount, 3);
  assert.equal(health.components.bugs.penaltyPoints, 18);
  assert.equal(health.components.apiAvailability.score, (100 + (8 / 9) * 100) / 2);
  assert.equal(health.components.apiAvailability.sampleCount, 10);
  assert.equal(health.status, "complete");
  assert.equal(health.coveragePercentage, 100);
  assert.equal(health.overallScore, 84);
});

test("caps bug penalties at zero and scores zero observed bugs as complete bug data", () => {
  const penalized = projectHealthService.calculateHealthFromStats(
    makeHealthInput({
      bugStatusSeverityCounts: [
        { status: "Open", severity: "Critical", count: 5 },
      ],
    })
  );
  assert.equal(penalized.components.bugs.score, 0);
  assert.equal(penalized.components.bugs.penaltyPoints, 125);

  const noBugs = projectHealthService.calculateHealthFromStats(
    makeHealthInput({ bugStatusSeverityCounts: [] })
  );
  assert.equal(noBugs.components.bugs.score, 100);
  assert.equal(noBugs.components.bugs.sampleCount, 0);
  assert.equal(noBugs.components.bugs.available, true);
});

test("marks missing task and API data unavailable and enforces the 60% threshold", () => {
  const noTasksOrMonitors = projectHealthService.calculateHealthFromStats(
    makeHealthInput({
      taskStats: { totalTasks: 0, completedTasks: 0 },
      activeEndpointCount: 0,
      endpointCheckCounts: [],
    })
  );
  assert.equal(noTasksOrMonitors.components.tasks.score, null);
  assert.equal(noTasksOrMonitors.components.apiAvailability.score, null);
  assert.equal(noTasksOrMonitors.status, "insufficient_data");
  assert.equal(noTasksOrMonitors.overallScore, null);
  assert.equal(noTasksOrMonitors.coveragePercentage, 35);

  const activeEndpointsWithoutChecks =
    projectHealthService.calculateHealthFromStats(
      makeHealthInput({
        activeEndpointCount: 2,
        endpointCheckCounts: [
          { totalChecks: 0, successfulChecks: 0 },
          { totalChecks: 0, successfulChecks: 0 },
        ],
      })
    );
  assert.equal(activeEndpointsWithoutChecks.components.apiAvailability.available, false);

  const exactlySixtyPercent =
    projectHealthService.calculateHealthFromStats(
      makeHealthInput({
        taskStats: { totalTasks: 0, completedTasks: 0 },
        endpointCheckCounts: [{ totalChecks: 1, successfulChecks: 0 }],
      })
    );
  assert.equal(exactlySixtyPercent.coveragePercentage, 60);
  assert.equal(exactlySixtyPercent.status, "partial");
  assert.equal(exactlySixtyPercent.overallScore, 58);
});

test("rounds normalized overall scores to the nearest integer", () => {
  const health = projectHealthService.calculateHealthFromStats(
    makeHealthInput({
      taskStats: { totalTasks: 2, completedTasks: 1 },
      endpointCheckCounts: [{ totalChecks: 100, successfulChecks: 74 }],
    })
  );

  assert.equal(health.overallScore, 74);
});

test("health queries use active endpoints and the trailing 30-day check window", async (t) => {
  const originalTaskAggregate = Task.aggregate;
  const originalBugAggregate = Bug.aggregate;
  const originalEndpointFind = MonitoredEndpoint.find;
  const originalCheckAggregate = MonitorCheck.aggregate;
  const projectId = new Project.base.Types.ObjectId(TEST_PROJECT_ID);
  const endpointId = new Project.base.Types.ObjectId("64b000000000000000000002");
  const now = new Date("2026-12-18T00:00:00.000Z");
  let taskPipeline;
  let bugPipeline;
  let endpointFilter;
  let checkPipeline;

  t.after(() => {
    Task.aggregate = originalTaskAggregate;
    Bug.aggregate = originalBugAggregate;
    MonitoredEndpoint.find = originalEndpointFind;
    MonitorCheck.aggregate = originalCheckAggregate;
  });

  Task.aggregate = async (pipeline) => {
    taskPipeline = pipeline;
    return [];
  };
  Bug.aggregate = async (pipeline) => {
    bugPipeline = pipeline;
    return [];
  };
  MonitoredEndpoint.find = (filter) => {
    endpointFilter = filter;
    return {
      select() {
        return {
          lean: async () => [{ _id: endpointId, project: projectId }],
        };
      },
    };
  };
  MonitorCheck.aggregate = async (pipeline) => {
    checkPipeline = pipeline;
    return [{ _id: endpointId, totalChecks: 2, successfulChecks: 1 }];
  };

  const [health] = await projectHealthService
    .calculateProjectHealthForProjects([{ _id: projectId }], now)
    .then((scores) => [scores.get(String(projectId))]);

  assert.deepEqual(taskPipeline[0].$match, { project: { $in: [projectId] } });
  assert.deepEqual(bugPipeline[0].$match, { project: { $in: [projectId] } });
  assert.deepEqual(endpointFilter, {
    project: { $in: [projectId] },
    isActive: true,
    deletedAt: null,
  });
  assert.deepEqual(checkPipeline[0].$match, {
    endpoint: { $in: [endpointId] },
    checkedAt: {
      $gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
      $lte: now,
    },
  });
  assert.equal(health.components.apiAvailability.sampleCount, 2);
  assert.equal(health.components.apiAvailability.score, 50);
});

test("project health queries respect Admin, owner, and Tester membership access", async (t) => {
  const originalFindOne = Project.findOne;
  const originalCalculate =
    projectHealthService.calculateProjectHealthForProjects;
  const projectId = new Project.base.Types.ObjectId(TEST_PROJECT_ID);
  const userId = new Project.base.Types.ObjectId("64b000000000000000000003");
  let queryFilter;
  let calculatedProjects;

  t.after(() => {
    Project.findOne = originalFindOne;
    projectHealthService.calculateProjectHealthForProjects = originalCalculate;
  });

  assert.deepEqual(projectAccessFilter({ role: "Admin", _id: userId }), {});
  assert.deepEqual(projectAccessFilter({ role: "Developer", _id: userId }), {
    owner: userId,
  });
  assert.deepEqual(projectAccessFilter({ role: "Tester", _id: userId }), {
    $or: [{ owner: userId }, { members: userId }],
  });

  Project.findOne = (filter) => {
    queryFilter = filter;
    return {
      select() {
        return {
          lean: async () => null,
        };
      },
    };
  };
  projectHealthService.calculateProjectHealthForProjects = async (projects) => {
    calculatedProjects = projects;
    return new Map();
  };

  const res = makeResponse();
  await getProjectHealth(
    {
      params: { projectId: String(projectId) },
      user: { _id: userId, role: "Tester" },
    },
    res,
    (error) => {
      throw error;
    }
  );

  assert.deepEqual(queryFilter, {
    _id: String(projectId),
    $or: [{ owner: userId }, { members: userId }],
  });
  assert.equal(res.statusCode, 404);
  assert.equal(calculatedProjects, undefined);
});

test("project collection health is scoped to the authenticated user", async (t) => {
  const originalFind = Project.find;
  const originalCalculate =
    projectHealthService.calculateProjectHealthForProjects;
  const userId = new Project.base.Types.ObjectId("64b000000000000000000003");
  let queryFilter;
  let calculatedProjects;

  t.after(() => {
    Project.find = originalFind;
    projectHealthService.calculateProjectHealthForProjects = originalCalculate;
  });

  Project.find = (filter) => {
    queryFilter = filter;
    const query = {
      select() {
        return query;
      },
      sort() {
        return query;
      },
      lean: async () => [{ _id: TEST_PROJECT_ID, name: "Owned project" }],
    };
    return query;
  };
  projectHealthService.calculateProjectHealthForProjects = async (projects) => {
    calculatedProjects = projects;
    return new Map([
      [
        TEST_PROJECT_ID,
        { projectId: TEST_PROJECT_ID, overallScore: 80, status: "complete" },
      ],
    ]);
  };

  const res = makeResponse();
  await listProjectHealth(
    { user: { _id: userId, role: "Developer" } },
    res,
    (error) => {
      throw error;
    }
  );

  assert.deepEqual(queryFilter, { owner: userId });
  assert.equal(calculatedProjects.length, 1);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.projects[0].health.overallScore, 80);
});

test("project health endpoints remain under the authenticated project router", () => {
  assert.equal(projectRoutes.stack[0].handle, authenticate);
  const paths = projectRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => layer.route.path);
  assert.ok(paths.includes("/health"));
  assert.ok(paths.includes("/:projectId/health"));
});
