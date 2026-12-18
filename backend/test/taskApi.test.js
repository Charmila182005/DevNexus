const test = require("node:test");
const assert = require("node:assert/strict");
const Project = require("../src/models/Project");
const Task = require("../src/models/Task");
const {
  createTask,
  getVisibleProjectIds,
  projectAccessFilter,
  updateTaskStatus,
} = require("../src/controllers/taskController");
const authorizeRoles = require("../src/middleware/authorizeRoles");
const {
  validateTaskBody,
  validateTaskListQuery,
  validateTaskStatusBody,
} = require("../src/validators/taskValidators");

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

test("validates task creation fields and rejects client-controlled identity", () => {
  const valid = runValidator(validateTaskBody, {
    method: "POST",
    body: {
      projectId: "64b000000000000000000001",
      title: "  Add task endpoint ",
      description: " Backend API ",
      priority: "High",
      dueDate: "2026-12-20",
    },
  });

  assert.equal(valid.nextCalled, true);
  assert.equal(valid.req.validatedTask.title, "Add task endpoint");
  assert.equal(valid.req.validatedTask.description, "Backend API");
  assert.equal(valid.req.validatedTask.dueDate.toISOString(), "2026-12-20T00:00:00.000Z");

  const forged = runValidator(validateTaskBody, {
    method: "POST",
    body: {
      projectId: "64b000000000000000000001",
      title: "A valid title",
      owner: "64b000000000000000000002",
      createdBy: "64b000000000000000000003",
      userId: "64b000000000000000000004",
      status: "Completed",
    },
  });

  assert.equal(forged.nextCalled, false);
  assert.equal(forged.res.statusCode, 400);
  assert.ok(forged.res.body.errors.owner);
  assert.ok(forged.res.body.errors.createdBy);
  assert.ok(forged.res.body.errors.userId);
  assert.ok(forged.res.body.errors.status);
});

test("rejects invalid task fields, status payloads, and list filters", () => {
  const invalidDate = runValidator(validateTaskBody, {
    method: "POST",
    body: {
      projectId: "64b000000000000000000001",
      title: "OK",
      dueDate: "not-a-date",
    },
  });
  assert.equal(invalidDate.nextCalled, false);
  assert.equal(invalidDate.res.statusCode, 400);

  const invalidCalendarDate = runValidator(validateTaskBody, {
    method: "POST",
    body: {
      projectId: "64b000000000000000000001",
      title: "Valid title",
      dueDate: "2026-02-31",
    },
  });
  assert.equal(invalidCalendarDate.nextCalled, false);

  const invalidStatus = runValidator(validateTaskStatusBody, {
    body: { status: "Unknown" },
  });
  assert.equal(invalidStatus.nextCalled, false);
  assert.equal(invalidStatus.res.statusCode, 400);

  const forgedStatus = runValidator(validateTaskStatusBody, {
    body: {
      status: "Completed",
      createdBy: "64b000000000000000000003",
    },
  });
  assert.equal(forgedStatus.nextCalled, false);

  const invalidFilters = runValidator(validateTaskListQuery, {
    query: {
      page: "0",
      projectId: "not-an-object-id",
      status: "Unknown",
      owner: "64b000000000000000000002",
    },
  });
  assert.equal(invalidFilters.nextCalled, false);
  assert.equal(invalidFilters.res.statusCode, 400);
});

test("Admin sees all projects; Developers see owned projects and Testers see assigned projects", () => {
  const userId = "64b000000000000000000002";
  const testerFilter = { $or: [{ owner: userId }, { members: userId }] };
  assert.deepEqual(projectAccessFilter({ role: "Admin", _id: userId }), {});
  assert.deepEqual(projectAccessFilter({ role: "Developer", _id: userId }), {
    owner: userId,
  });
  assert.deepEqual(projectAccessFilter({ role: "Tester", _id: userId }), testerFilter);
});

test("Admin and Developer are writable roles; Tester is read-only", () => {
  for (const role of ["Admin", "Developer"]) {
    const req = { user: { role } };
    const res = makeResponse();
    let nextCalled = false;
    authorizeRoles("Admin", "Developer")(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  }

  const req = { user: { role: "Tester" } };
  const res = makeResponse();
  let nextCalled = false;
  authorizeRoles("Admin", "Developer")(req, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test("task creation checks project ownership and derives creator from authentication", async (t) => {
  const originalFindOne = Project.findOne;
  const originalCreate = Task.create;
  const projectId = "64b000000000000000000001";
  const userId = "64b000000000000000000002";
  let projectFilter;
  let createdTask;

  t.after(() => {
    Project.findOne = originalFindOne;
    Task.create = originalCreate;
  });

  Project.findOne = (filter) => {
    projectFilter = filter;
    return {
      select: async () => ({ _id: projectId }),
    };
  };
  Task.create = async (input) => {
    createdTask = input;
    return {
      _id: "64b000000000000000000003",
      ...input,
      populate: async function populate() {
        return this;
      },
    };
  };

  const req = {
    user: { _id: userId, role: "Developer" },
    validatedTask: {
      projectId,
      title: "Add task endpoint",
      priority: "Medium",
    },
  };
  const res = makeResponse();
  let nextError;

  await createTask(req, res, (error) => {
    nextError = error;
  });

  assert.equal(nextError, undefined);
  assert.deepEqual(projectFilter, { _id: projectId, owner: userId });
  assert.equal(createdTask.project, projectId);
  assert.equal(createdTask.createdBy, userId);
  assert.equal(res.statusCode, 201);
});

test("status updates query only tasks in projects the current user owns", async (t) => {
  const originalProjectFind = Project.find;
  const originalTaskFindOne = Task.findOne;
  const userId = "64b000000000000000000002";
  const ownProjectId = "64b000000000000000000001";
  let projectFilter;
  let taskFilter;

  t.after(() => {
    Project.find = originalProjectFind;
    Task.findOne = originalTaskFindOne;
  });

  Project.find = (filter) => {
    projectFilter = filter;
    return {
      select() {
        return {
          lean: async () => [{ _id: ownProjectId }],
        };
      },
    };
  };
  Task.findOne = async (filter) => {
    taskFilter = filter;
    return null;
  };

  const res = makeResponse();
  await updateTaskStatus(
    {
      user: { _id: userId, role: "Developer" },
      params: { taskId: "64b000000000000000000004" },
      validatedTaskStatus: { status: "Completed" },
    },
    res,
    (error) => {
      throw error;
    }
  );

  assert.deepEqual(projectFilter, { owner: userId });
  assert.deepEqual(taskFilter, {
    _id: "64b000000000000000000004",
    project: { $in: [ownProjectId] },
  });
  assert.equal(res.statusCode, 404);
});

test("visible project lookup applies Tester project membership filters", async (t) => {
  const originalFind = Project.find;
  const userId = "64b000000000000000000002";
  let queryFilter;

  t.after(() => {
    Project.find = originalFind;
  });
  Project.find = (filter) => {
    queryFilter = filter;
    return {
      select() {
        return {
          lean: async () => [{ _id: "64b000000000000000000001" }],
        };
      },
    };
  };

  const projectIds = await getVisibleProjectIds({
    role: "Tester",
    _id: userId,
  });
  assert.deepEqual(queryFilter, {
    $or: [{ owner: userId }, { members: userId }],
  });
  assert.deepEqual(projectIds, ["64b000000000000000000001"]);
});
