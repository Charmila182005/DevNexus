const TASK_STATUSES = ["Open", "In Progress", "Review", "Completed"];
const TASK_PRIORITIES = ["Low", "Medium", "High", "Critical"];
const CREATE_FIELDS = new Set([
  "projectId",
  "title",
  "description",
  "priority",
  "dueDate",
]);
const LIST_QUERY_FIELDS = new Set(["page", "limit", "projectId", "status"]);
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function rejectUnknownFields(input, allowedFields, errors) {
  for (const key of Object.keys(input)) {
    if (!allowedFields.has(key)) {
      errors[key] = "This field is not allowed.";
    }
  }
}

function parseDueDate(value, errors) {
  if (value === null || value === "") {
    return null;
  }

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    errors.dueDate = "Due date must be a valid ISO date or null.";
    return undefined;
  }

  const date = new Date(value);
  if (
    Number.isNaN(date.valueOf()) ||
    (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
      date.toISOString().slice(0, 10) !== value)
  ) {
    errors.dueDate = "Due date must be a valid ISO date or null.";
    return undefined;
  }

  return date;
}

function validateTaskBody(req, res, next) {
  if (!isObject(req.body)) {
    return res.status(400).json({
      success: false,
      message: "Request body must be a JSON object.",
    });
  }

  const input = req.body;
  const errors = {};
  const validated = {};
  rejectUnknownFields(input, CREATE_FIELDS, errors);

  if (typeof input.projectId !== "string" || !OBJECT_ID_PATTERN.test(input.projectId)) {
    errors.projectId = "Choose a valid project.";
  } else {
    validated.projectId = input.projectId;
  }

  if (typeof input.title !== "string") {
    errors.title = "Task title is required.";
  } else {
    validated.title = input.title.trim();
    if (validated.title.length < 3 || validated.title.length > 160) {
      errors.title = "Task title must be between 3 and 160 characters.";
    }
  }

  if (Object.hasOwn(input, "description")) {
    if (typeof input.description !== "string") {
      errors.description = "Task description must be a string.";
    } else if (input.description.length > 2000) {
      errors.description = "Task description cannot exceed 2000 characters.";
    } else {
      validated.description = input.description.trim();
    }
  }

  if (Object.hasOwn(input, "priority")) {
    if (!TASK_PRIORITIES.includes(input.priority)) {
      errors.priority = "Choose a valid task priority.";
    } else {
      validated.priority = input.priority;
    }
  }

  if (Object.hasOwn(input, "dueDate")) {
    const dueDate = parseDueDate(input.dueDate, errors);
    if (dueDate !== undefined) {
      validated.dueDate = dueDate;
    }
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the task details.",
      errors,
    });
  }

  req.validatedTask = validated;
  return next();
}

function validateTaskStatusBody(req, res, next) {
  if (
    !isObject(req.body) ||
    Object.keys(req.body).length !== 1 ||
    !TASK_STATUSES.includes(req.body.status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide only a valid task status.",
    });
  }

  req.validatedTaskStatus = { status: req.body.status };
  return next();
}

function validateTaskId(req, res, next) {
  if (!OBJECT_ID_PATTERN.test(req.params.taskId)) {
    return res.status(400).json({
      success: false,
      message: "Task ID is invalid.",
    });
  }

  return next();
}

function validateTaskListQuery(req, res, next) {
  const errors = {};
  rejectUnknownFields(req.query, LIST_QUERY_FIELDS, errors);

  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);
  if (!Number.isInteger(page) || page < 1) {
    errors.page = "Page must be a positive integer.";
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.limit = "Limit must be between 1 and 100.";
  }
  if (
    req.query.projectId !== undefined &&
    (typeof req.query.projectId !== "string" ||
      !OBJECT_ID_PATTERN.test(req.query.projectId))
  ) {
    errors.projectId = "Project ID is invalid.";
  }
  if (
    req.query.status !== undefined &&
    !TASK_STATUSES.includes(req.query.status)
  ) {
    errors.status = "Choose a valid task status.";
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the task filters.",
      errors,
    });
  }

  req.taskListQuery = {
    page,
    limit,
    projectId: req.query.projectId,
    status: req.query.status,
  };
  return next();
}

module.exports = {
  validateTaskBody,
  validateTaskId,
  validateTaskListQuery,
  validateTaskStatusBody,
};
