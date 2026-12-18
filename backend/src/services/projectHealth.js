const Bug = require("../models/Bug");
const MonitoredEndpoint = require("../models/MonitoredEndpoint");
const MonitorCheck = require("../models/MonitorCheck");
const Task = require("../models/Task");

const FORMULA_VERSION = "health-v1";
const HEALTH_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const COMPONENT_WEIGHTS = {
  tasks: 40,
  bugs: 35,
  apiAvailability: 25,
};
const BUG_PENALTIES = {
  Critical: 25,
  High: 10,
  Medium: 4,
  Low: 1,
};
const UNRESOLVED_BUG_STATUSES = new Set(["Open", "In Progress"]);

function calculateHealthFromStats({
  projectId,
  taskStats,
  bugStatusSeverityCounts,
  activeEndpointCount,
  endpointCheckCounts,
  calculatedAt = new Date(),
}) {
  const totalTasks = taskStats.totalTasks;
  const completedTasks = taskStats.completedTasks;
  const tasksAvailable = totalTasks > 0;
  const taskScore = tasksAvailable
    ? (completedTasks / totalTasks) * 100
    : null;

  const unresolvedBugsBySeverity = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };
  let totalBugs = 0;
  let unresolvedBugCount = 0;

  for (const row of bugStatusSeverityCounts) {
    totalBugs += row.count;
    if (
      UNRESOLVED_BUG_STATUSES.has(row.status) &&
      Object.hasOwn(unresolvedBugsBySeverity, row.severity)
    ) {
      unresolvedBugsBySeverity[row.severity] += row.count;
      unresolvedBugCount += row.count;
    }
  }

  const penaltyPoints = Object.entries(unresolvedBugsBySeverity).reduce(
    (total, [severity, count]) => total + BUG_PENALTIES[severity] * count,
    0
  );
  const bugScore = Math.max(0, 100 - penaltyPoints);
  const measuredEndpoints = endpointCheckCounts.filter(
    (endpoint) => endpoint.totalChecks > 0
  );
  const totalChecks = measuredEndpoints.reduce(
    (total, endpoint) => total + endpoint.totalChecks,
    0
  );
  const apiAvailable = activeEndpointCount > 0 && measuredEndpoints.length > 0;
  const apiScore = apiAvailable
    ? measuredEndpoints.reduce(
        (total, endpoint) =>
          total + (endpoint.successfulChecks / endpoint.totalChecks) * 100,
        0
      ) / measuredEndpoints.length
    : null;

  const components = {
    tasks: {
      score: taskScore,
      weight: COMPONENT_WEIGHTS.tasks,
      available: tasksAvailable,
      sampleCount: totalTasks,
      completedCount: completedTasks,
    },
    bugs: {
      score: bugScore,
      weight: COMPONENT_WEIGHTS.bugs,
      available: true,
      sampleCount: totalBugs,
      unresolvedCount: unresolvedBugCount,
      unresolvedBySeverity: unresolvedBugsBySeverity,
      penaltyPoints,
    },
    apiAvailability: {
      score: apiScore,
      weight: COMPONENT_WEIGHTS.apiAvailability,
      available: apiAvailable,
      sampleCount: totalChecks,
      activeEndpointCount,
      endpointsWithChecks: measuredEndpoints.length,
    },
  };

  const availableComponents = Object.values(components).filter(
    (component) => component.available
  );
  const coveragePercentage = availableComponents.reduce(
    (total, component) => total + component.weight,
    0
  );
  const status =
    coveragePercentage < 60
      ? "insufficient_data"
      : coveragePercentage < 100
        ? "partial"
        : "complete";
  const overallScore =
    status === "insufficient_data"
      ? null
      : Math.round(
          availableComponents.reduce(
            (total, component) =>
              total + component.score * component.weight,
            0
          ) / coveragePercentage
        );

  return {
    projectId: String(projectId),
    formulaVersion: FORMULA_VERSION,
    calculatedAt: calculatedAt.toISOString(),
    status,
    overallScore,
    coveragePercentage,
    components,
  };
}

async function calculateProjectHealthForProjects(projects, now = new Date()) {
  const scores = new Map();
  if (projects.length === 0) {
    return scores;
  }

  const projectIds = projects.map((project) => project._id);
  const windowStart = new Date(now.getTime() - HEALTH_WINDOW_MS);
  const [taskRows, bugRows, endpoints] = await Promise.all([
    Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: "$project",
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: {
              $cond: [{ $eq: ["$status", "Completed"] }, 1, 0],
            },
          },
        },
      },
    ]),
    Bug.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: {
            project: "$project",
            status: "$status",
            severity: "$severity",
          },
          count: { $sum: 1 },
        },
      },
    ]),
    MonitoredEndpoint.find({
      project: { $in: projectIds },
      isActive: true,
      deletedAt: null,
    })
      .select("_id project")
      .lean(),
  ]);

  const endpointIds = endpoints.map((endpoint) => endpoint._id);
  const checkRows =
    endpointIds.length === 0
      ? []
      : await MonitorCheck.aggregate([
          {
            $match: {
              endpoint: { $in: endpointIds },
              checkedAt: { $gte: windowStart, $lte: now },
            },
          },
          {
            $group: {
              _id: "$endpoint",
              totalChecks: { $sum: 1 },
              successfulChecks: {
                $sum: {
                  $cond: [{ $eq: ["$success", true] }, 1, 0],
                },
              },
            },
          },
        ]);

  const taskStatsByProject = new Map();
  const bugRowsByProject = new Map();
  const endpointsByProject = new Map();
  const checksByEndpoint = new Map(
    checkRows.map((row) => [
      String(row._id),
      {
        totalChecks: row.totalChecks,
        successfulChecks: row.successfulChecks,
      },
    ])
  );

  for (const project of projects) {
    const projectId = String(project._id);
    taskStatsByProject.set(projectId, {
      totalTasks: 0,
      completedTasks: 0,
    });
    bugRowsByProject.set(projectId, []);
    endpointsByProject.set(projectId, []);
  }

  for (const row of taskRows) {
    taskStatsByProject.set(String(row._id), {
      totalTasks: row.totalTasks,
      completedTasks: row.completedTasks,
    });
  }

  for (const row of bugRows) {
    const projectId = String(row._id.project);
    const projectRows = bugRowsByProject.get(projectId);
    if (projectRows) {
      projectRows.push({
        status: row._id.status,
        severity: row._id.severity,
        count: row.count,
      });
    }
  }

  for (const endpoint of endpoints) {
    const projectEndpoints = endpointsByProject.get(String(endpoint.project));
    if (projectEndpoints) {
      projectEndpoints.push(
        checksByEndpoint.get(String(endpoint._id)) || {
          totalChecks: 0,
          successfulChecks: 0,
        }
      );
    }
  }

  for (const project of projects) {
    const projectId = String(project._id);
    const endpointCheckCounts = endpointsByProject.get(projectId);
    scores.set(
      projectId,
      calculateHealthFromStats({
        projectId,
        taskStats: taskStatsByProject.get(projectId),
        bugStatusSeverityCounts: bugRowsByProject.get(projectId),
        activeEndpointCount: endpointCheckCounts.length,
        endpointCheckCounts,
        calculatedAt: now,
      })
    );
  }

  return scores;
}

module.exports = {
  BUG_PENALTIES,
  COMPONENT_WEIGHTS,
  FORMULA_VERSION,
  HEALTH_WINDOW_MS,
  calculateHealthFromStats,
  calculateProjectHealthForProjects,
};
