const BUG_SEVERITIES = ["Critical", "High", "Medium", "Low"]
const BUG_STATUSES = ["Open", "In Progress", "Resolved", "Closed"]
const CREATE_FIELDS = new Set([
  "projectId",
  "title",
  "description",
  "severity",
  "stepsToReproduce",
  "expectedResult",
  "actualResult",
  "environment",
])
const UPDATE_FIELDS = new Set([
  "title",
  "description",
  "severity",
  "status",
  "stepsToReproduce",
  "expectedResult",
  "actualResult",
  "environment",
])
const LIST_QUERY_FIELDS = new Set(["page", "limit", "projectId", "status", "severity"])
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i
const TEXT_LIMITS = {
  title: 160,
  description: 5000,
  stepsToReproduce: 5000,
  expectedResult: 2000,
  actualResult: 2000,
  environment: 1000,
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function rejectUnknownFields(input, allowedFields, errors) {
  for (const key of Object.keys(input)) {
    if (!allowedFields.has(key)) {
      errors[key] = "This field is not allowed."
    }
  }
}

function validateBugBody(req, res, next) {
  if (!isObject(req.body)) {
    return res.status(400).json({
      success: false,
      message: "Request body must be a JSON object.",
    })
  }

  const input = req.body
  const isCreate = req.method === "POST"
  const errors = {}
  const validated = {}
  rejectUnknownFields(input, isCreate ? CREATE_FIELDS : UPDATE_FIELDS, errors)

  if (Object.hasOwn(input, "projectId")) {
    if (typeof input.projectId !== "string" || !OBJECT_ID_PATTERN.test(input.projectId)) {
      errors.projectId = "Choose a valid project."
    } else {
      validated.projectId = input.projectId
    }
  } else if (isCreate) {
    errors.projectId = "A project is required."
  }

  for (const field of Object.keys(TEXT_LIMITS)) {
    if (Object.hasOwn(input, field)) {
      if (typeof input[field] !== "string") {
        errors[field] = `${field} must be a string.`
        continue
      }

      const value = input[field].trim()
      if (value.length > TEXT_LIMITS[field]) {
        errors[field] = `${field} cannot exceed ${TEXT_LIMITS[field]} characters.`
      } else if (field === "title" && value.length < 3) {
        errors[field] = "Title must be between 3 and 160 characters."
      } else if (field === "description" && value.length < 1) {
        errors[field] = "A detailed description is required."
      } else {
        validated[field] = value
      }
    } else if (isCreate && ["title", "description"].includes(field)) {
      errors[field] = `${field} is required.`
    }
  }

  if (Object.hasOwn(input, "severity")) {
    if (!BUG_SEVERITIES.includes(input.severity)) {
      errors.severity = "Choose a valid severity."
    } else {
      validated.severity = input.severity
    }
  } else if (isCreate) {
    validated.severity = "Medium"
  }

  if (Object.hasOwn(input, "status")) {
    if (!BUG_STATUSES.includes(input.status)) {
      errors.status = "Choose a valid status."
    } else {
      validated.status = input.status
    }
  }

  if (!isCreate && Object.keys(validated).length === 0) {
    errors.body = "Provide at least one bug report field to update."
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the bug report details.",
      errors,
    })
  }

  req.validatedBug = validated
  return next()
}

function validateBugId(req, res, next) {
  if (!OBJECT_ID_PATTERN.test(req.params.bugId)) {
    return res.status(400).json({
      success: false,
      message: "Bug report ID is invalid.",
    })
  }

  return next()
}

function validateBugListQuery(req, res, next) {
  const errors = {}
  rejectUnknownFields(req.query, LIST_QUERY_FIELDS, errors)

  const page = req.query.page === undefined ? 1 : Number(req.query.page)
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit)
  if (!Number.isInteger(page) || page < 1) {
    errors.page = "Page must be a positive integer."
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.limit = "Limit must be between 1 and 100."
  }
  if (req.query.projectId !== undefined && !OBJECT_ID_PATTERN.test(req.query.projectId)) {
    errors.projectId = "Project ID is invalid."
  }
  if (req.query.status !== undefined && !BUG_STATUSES.includes(req.query.status)) {
    errors.status = "Choose a valid status."
  }
  if (req.query.severity !== undefined && !BUG_SEVERITIES.includes(req.query.severity)) {
    errors.severity = "Choose a valid severity."
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: "Please correct the bug report filters.",
      errors,
    })
  }

  req.bugListQuery = {
    page,
    limit,
    projectId: req.query.projectId,
    status: req.query.status,
    severity: req.query.severity,
  }
  return next()
}

module.exports = {
  validateBugBody,
  validateBugId,
  validateBugListQuery,
}
