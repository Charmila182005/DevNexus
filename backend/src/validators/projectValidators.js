const PROJECT_STATUSES = [
  "Planning",
  "Active",
  "On hold",
  "Completed",
  "Archived",
];
const PROJECT_PRIORITIES = ["Low", "Medium", "High", "Critical"];
const ALLOWED_PROJECT_FIELDS = new Set([
  "name",
  "description",
  "status",
  "priority",
  "startDate",
  "targetDate",
]);
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseDate(value, field, errors) {
  if (value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    errors[field] = `${field} must be a valid ISO date or null.`;
    return undefined;
  }

  const date = new Date(value);
  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) || Number.isNaN(date.valueOf())) {
    errors[field] = `${field} must be a valid ISO date or null.`;
    return undefined;
  }

  return date;
}

function validateProjectBody(req, res, next) {
  if (!isObject(req.body)) {
    return res.status(400).json({
      success: false,
      message: "Request body must be a JSON object.",
    });
  }

  const errors = {};
  const input = req.body;

  for (const key of Object.keys(input)) {
    if (!ALLOWED_PROJECT_FIELDS.has(key)) {
      errors[key] = "This field is not allowed.";
    }
  }

  const validated = {};

  if (Object.hasOwn(input, "name")) {
    if (typeof input.name !== "string") {
      errors.name = "Project name must be a string.";
    } else {
      validated.name = input.name.trim();
      if (validated.name.length < 2 || validated.name.length > 120) {
        errors.name = "Project name must be between 2 and 120 characters.";
      }
    }
  } else if (req.method === "POST") {
    errors.name = "Project name is required.";
  }

  if (Object.hasOwn(input, "description")) {
    if (typeof input.description !== "string") {
      errors.description = "Project description must be a string.";
    } else if (input.description.length > 2000) {
      errors.description = "Project description cannot exceed 2000 characters.";
    } else {
      validated.description = input.description.trim();
    }
  }

  if (Object.hasOwn(input, "status")) {
    if (!PROJECT_STATUSES.includes(input.status)) {
      errors.status = "Choose a valid project status.";
    } else {
      validated.status = input.status;
    }
  }

  if (Object.hasOwn(input, "priority")) {
    if (!PROJECT_PRIORITIES.includes(input.priority)) {
      errors.priority = "Choose a valid project priority.";
    } else {
      validated.priority = input.priority;
    }
  }

  for (const field of ["startDate", "targetDate"]) {
    if (Object.hasOwn(input, field)) {
      const date = parseDate(input[field], field, errors);
      if (date !== undefined) {
        validated[field] = date;
      }
    }
  }

  if (
    validated.startDate &&
    validated.targetDate &&
    validated.targetDate < validated.startDate
  ) {
    errors.targetDate = "Target date cannot be before start date.";
  }

  if (req.method === "PATCH" && Object.keys(validated).length === 0) {
    errors.body = "Provide at least one project field to update.";
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the project details.",
      errors,
    });
  }

  req.validatedProject = validated;
  return next();
}

function validateProjectId(req, res, next) {
  if (!OBJECT_ID_PATTERN.test(req.params.projectId)) {
    return res.status(400).json({
      success: false,
      message: "Project ID is invalid.",
    });
  }

  return next();
}

function validateProjectTesters(req, res, next) {
  const body = req.body;
  const testerIds = body?.testerIds;

  if (
    !isObject(body) ||
    Object.keys(body).length !== 1 ||
    !Array.isArray(testerIds) ||
    testerIds.length > 100 ||
    testerIds.some((id) => typeof id !== "string" || !OBJECT_ID_PATTERN.test(id)) ||
    new Set(testerIds).size !== testerIds.length
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide up to 100 unique valid Tester IDs.",
    });
  }

  req.validatedTesterIds = testerIds;
  return next();
}

function validatePagination(req, res, next) {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Page must be positive; limit must be between 1 and 100.",
    });
  }

  req.pagination = { page, limit };
  return next();
}

module.exports = {
  validatePagination,
  validateProjectBody,
  validateProjectId,
  validateProjectTesters,
};
