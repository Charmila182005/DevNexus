const test = require("node:test");
const assert = require("node:assert/strict");
const Bug = require("../src/models/Bug");
const Project = require("../src/models/Project");
const User = require("../src/models/User");
const {
  accessFilter,
  getProject,
  listProjects,
  updateProjectTesters,
} = require("../src/controllers/projectController");
const { createBug } = require("../src/controllers/bugController");
const { projectAccessFilter: bugProjectAccessFilter } = require("../src/controllers/bugController");
const { projectAccessFilter: taskProjectAccessFilter } = require("../src/controllers/taskController");
const { projectAccessFilter: healthProjectAccessFilter } = require("../src/controllers/projectHealthController");
const { validateProjectTesters } = require("../src/validators/projectValidators");
const { listUsers } = require("../src/controllers/authController");
const { validateUserListQuery } = require("../src/validators/authValidators");
const projectRoutes = require("../src/routes/projectRoutes");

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

function runValidator(validator, req) {
  const res = makeResponse();
  let nextCalled = false;
  validator(req, res, () => {
    nextCalled = true;
  });
  return { req, res, nextCalled };
}

test("Tester access filters expose only owned or explicitly assigned projects", () => {
  const testerId = "64b000000000000000000002";
  const expected = { $or: [{ owner: testerId }, { members: testerId }] };

  assert.deepEqual(accessFilter({ role: "Admin", _id: testerId }), {});
  assert.deepEqual(accessFilter({ role: "Developer", _id: testerId }), {
    owner: testerId,
  });
  assert.deepEqual(accessFilter({ role: "Tester", _id: testerId }), expected);
  assert.deepEqual(bugProjectAccessFilter({ role: "Tester", _id: testerId }), expected);
  assert.deepEqual(taskProjectAccessFilter({ role: "Tester", _id: testerId }), expected);
  assert.deepEqual(healthProjectAccessFilter({ role: "Tester", _id: testerId }), expected);
});

test("Tester project listing returns assigned projects in the frontend API shape", async (t) => {
  const originalFind = Project.find;
  const originalCountDocuments = Project.countDocuments;
  const testerId = "64b000000000000000000002";
  const projectId = "64b000000000000000000001";
  let projectFilter;
  let countFilter;
  const projects = [{ _id: projectId, name: "Assigned project" }];

  t.after(() => {
    Project.find = originalFind;
    Project.countDocuments = originalCountDocuments;
  });

  Project.find = (filter) => {
    projectFilter = filter;
    return {
      populate() { return this; },
      sort() { return this; },
      skip() { return this; },
      limit() { return this; },
      lean: async () => projects,
    };
  };
  Project.countDocuments = async (filter) => {
    countFilter = filter;
    return 1;
  };

  const res = makeResponse();
  await listProjects(
    {
      pagination: { page: 1, limit: 10 },
      user: { _id: testerId, role: "Tester" },
    },
    res,
    (error) => { throw error; }
  );

  const expectedFilter = {
    $or: [{ owner: testerId }, { members: testerId }],
  };
  assert.deepEqual(projectFilter, expectedFilter);
  assert.deepEqual(countFilter, expectedFilter);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.projects, projects);
  assert.deepEqual(res.body.data.pagination, {
    page: 1,
    limit: 10,
    total: 1,
    pages: 1,
  });
});

test("project Tester assignment validates unique ObjectIds and rejects extra fields", () => {
  const validIds = ["64b000000000000000000001", "64b000000000000000000002"];
  const valid = runValidator(validateProjectTesters, {
    body: { testerIds: validIds },
  });
  assert.equal(valid.nextCalled, true);
  assert.deepEqual(valid.req.validatedTesterIds, validIds);

  for (const body of [
    { testerIds: [validIds[0], validIds[0]] },
    { testerIds: ["not-an-id"] },
    { testerIds: [], role: "Admin" },
    { testerIds: "64b000000000000000000001" },
  ]) {
    const invalid = runValidator(validateProjectTesters, { body });
    assert.equal(invalid.nextCalled, false);
    assert.equal(invalid.res.statusCode, 400);
  }
});

test("assignment persists unique Tester membership and removal clears it", async (t) => {
  const originalProjectFindOne = Project.findOne;
  const originalUserFind = User.find;
  const projectId = "64b000000000000000000001";
  const testerId = "64b000000000000000000002";

  t.after(() => {
    Project.findOne = originalProjectFindOne;
    User.find = originalUserFind;
  });

  const project = {
    members: [],
    async save() {},
    async populate() { return this; },
  };
  Project.findOne = async () => project;
  User.find = (filter) => ({
    select() {
      return {
        lean: async () => [...new Set(filter._id.$in)].map((_id) => ({ _id })),
      };
    },
  });

  const assigned = makeResponse();
  await updateProjectTesters(
    {
      params: { projectId },
      user: { _id: "64b000000000000000000003", role: "Admin" },
      validatedTesterIds: [testerId],
    },
    assigned,
    (error) => { throw error; }
  );

  assert.deepEqual(project.members, [testerId]);
  assert.equal(assigned.statusCode, 200);

  const assignedAgain = makeResponse();
  await updateProjectTesters(
    {
      params: { projectId },
      user: { _id: "64b000000000000000000003", role: "Admin" },
      validatedTesterIds: [testerId],
    },
    assignedAgain,
    (error) => { throw error; }
  );
  assert.equal(assignedAgain.statusCode, 200);
  assert.deepEqual(project.members, [testerId]);

  const removed = makeResponse();
  await updateProjectTesters(
    {
      params: { projectId },
      user: { _id: "64b000000000000000000003", role: "Admin" },
      validatedTesterIds: [],
    },
    removed,
    (error) => { throw error; }
  );

  assert.equal(removed.statusCode, 200);
  assert.deepEqual(project.members, []);
});

test("project Tester assignment rejects non-Admins in both route middleware and controller", async (t) => {
  const originalProjectFindOne = Project.findOne;
  let projectLookupCalled = false;
  t.after(() => {
    Project.findOne = originalProjectFindOne;
  });
  Project.findOne = () => {
    projectLookupCalled = true;
    throw new Error("Non-Admin must be rejected before project lookup.");
  };

  const route = projectRoutes.stack.find(
    (layer) => layer.route?.path === "/:projectId/testers"
  );
  assert.ok(route);
  const roleAuthorization = route.route.stack
    .map((layer) => layer.handle)
    .find((handler) => handler.name === "roleAuthorization");
  assert.ok(roleAuthorization);

  const middlewareRes = makeResponse();
  roleAuthorization(
    { user: { _id: "64b000000000000000000003", role: "Developer" } },
    middlewareRes,
    () => assert.fail("Developer must not pass project membership middleware.")
  );
  assert.equal(middlewareRes.statusCode, 403);

  const controllerRes = makeResponse();
  await updateProjectTesters(
    {
      params: { projectId: "64b000000000000000000001" },
      user: { _id: "64b000000000000000000003", role: "Tester" },
      validatedTesterIds: [],
    },
    controllerRes,
    (error) => { throw error; }
  );
  assert.equal(controllerRes.statusCode, 403);
  assert.equal(projectLookupCalled, false);
});

test("unassigned Testers cannot read a project or submit a bug report to it", async (t) => {
  const originalProjectFindOne = Project.findOne;
  const originalBugCreate = Bug.create;
  const testerId = "64b000000000000000000002";
  const projectId = "64b000000000000000000001";
  const expectedFilter = {
    _id: projectId,
    $or: [{ owner: testerId }, { members: testerId }],
  };
  let projectLookupFilter;
  let bugCreated = false;

  t.after(() => {
    Project.findOne = originalProjectFindOne;
    Bug.create = originalBugCreate;
  });

  Project.findOne = (filter) => {
    projectLookupFilter = filter;
    return {
      populate() { return this; },
      then(resolve) { resolve(null); },
      select: async () => null,
    };
  };

  const projectRes = makeResponse();
  await getProject(
    {
      params: { projectId },
      user: { _id: testerId, role: "Tester" },
    },
    projectRes,
    (error) => { throw error; }
  );
  assert.equal(projectRes.statusCode, 404);
  assert.deepEqual(projectLookupFilter, expectedFilter);

  Bug.create = async () => {
    bugCreated = true;
  };
  const bugRes = makeResponse();
  await createBug(
    {
      validatedBug: { projectId, title: "Test", description: "Test" },
      user: { _id: testerId, role: "Tester" },
    },
    bugRes,
    (error) => { throw error; }
  );
  assert.equal(bugRes.statusCode, 404);
  assert.equal(bugCreated, false);
  assert.deepEqual(projectLookupFilter, expectedFilter);
});

test("assigned Testers can submit bug reports in their accessible project", async (t) => {
  const originalProjectFindOne = Project.findOne;
  const originalBugCreate = Bug.create;
  const originalBugFindById = Bug.findById;
  const testerId = "64b000000000000000000002";
  const projectId = "64b000000000000000000001";
  const bugId = "64b000000000000000000003";
  const expectedFilter = {
    _id: projectId,
    $or: [{ owner: testerId }, { members: testerId }],
  };
  let projectLookupFilter;
  let createdBug;

  t.after(() => {
    Project.findOne = originalProjectFindOne;
    Bug.create = originalBugCreate;
    Bug.findById = originalBugFindById;
  });

  Project.findOne = (filter) => {
    projectLookupFilter = filter;
    return { select: async () => ({ _id: projectId }) };
  };
  Bug.create = async (input) => {
    createdBug = input;
    return { _id: bugId };
  };
  Bug.findById = () => ({
    populate() { return this; },
    then(resolve) {
      resolve({
        _id: bugId,
        title: "Assigned project report",
        toObject() {
          return {
            _id: bugId,
            title: "Assigned project report",
            project: projectId,
            reporter: testerId,
          };
        },
      });
    },
  });

  const res = makeResponse();
  await createBug(
    {
      validatedBug: {
        projectId,
        title: "Assigned project report",
        description: "A reproducible issue.",
      },
      user: { _id: testerId, role: "Tester" },
    },
    res,
    (error) => { throw error; }
  );

  assert.equal(res.statusCode, 201);
  assert.deepEqual(projectLookupFilter, expectedFilter);
  assert.equal(createdBug.project, projectId);
  assert.equal(createdBug.reporter, testerId);
});

test("user list filters are bounded and role-validated", () => {
  const valid = runValidator(validateUserListQuery, {
    query: { page: "2", limit: "50", role: "Tester" },
  });
  assert.equal(valid.nextCalled, true);
  assert.deepEqual(valid.req.userListQuery, { page: 2, limit: 50, role: "Tester" });

  const invalid = runValidator(validateUserListQuery, {
    query: { page: "0", limit: "101", role: "Root", password: "value" },
  });
  assert.equal(invalid.nextCalled, false);
  assert.equal(invalid.res.statusCode, 400);
  assert.ok(invalid.res.body.errors.role);
  assert.ok(invalid.res.body.errors.password);
});

test("Admin user listing returns role counts and only public account fields", async (t) => {
  const originalFind = User.find;
  const originalCountDocuments = User.countDocuments;
  const records = [{
    _id: "64b000000000000000000001",
    name: "Tester Account",
    email: "tester@example.com",
    role: "Tester",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  }];
  const filters = [];

  t.after(() => {
    User.find = originalFind;
    User.countDocuments = originalCountDocuments;
  });

  User.find = (filter) => {
    filters.push(filter);
    return {
      select(fields) {
        assert.equal(fields, "name email role createdAt");
        return this;
      },
      sort() { return this; },
      skip() { return this; },
      limit() { return this; },
      lean: async () => records,
    };
  };
  User.countDocuments = async (filter) => {
    if (filter.role === "Admin") return 1;
    if (filter.role === "Developer") return 2;
    if (filter.role === "Tester") return 3;
    return 6;
  };

  const res = makeResponse();
  await listUsers(
    { userListQuery: { page: 1, limit: 10, role: undefined } },
    res,
    (error) => { throw error; }
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.roleCounts, {
    Admin: 1,
    Developer: 2,
    Tester: 3,
  });
  assert.equal(res.body.data.pagination.total, 6);
  assert.equal("passwordHash" in res.body.data.users[0], false);
  assert.deepEqual(filters[0], {});
});
