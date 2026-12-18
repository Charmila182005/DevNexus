const ssrfGuard = require("../utils/ssrfGuard")

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"]
const CREATE_FIELDS = new Set([
  "name",
  "url",
  "method",
  "expectedStatus",
  "timeout",
  "intervalMinutes",
  "projectId",
])
const UPDATE_FIELDS = new Set([
  "name",
  "url",
  "method",
  "expectedStatus",
  "timeout",
  "intervalMinutes",
  "isActive",
])
const LIST_FIELDS = new Set(["page", "limit", "isActive", "projectId"])
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function rejectUnknown(input, allowed, errors) {
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) errors[key] = "This field is not allowed."
  }
}

function validateMonitoredEndpointBody(req, res, next) {
  if (!isObject(req.body)) {
    return res.status(400).json({ success: false, message: "Request body must be a JSON object." })
  }

  const creating = req.method === "POST"
  const errors = {}
  const input = req.body
  const validated = {}
  rejectUnknown(input, creating ? CREATE_FIELDS : UPDATE_FIELDS, errors)

  if (Object.hasOwn(input, "name")) {
    if (typeof input.name !== "string" || input.name.trim().length < 2 || input.name.trim().length > 120) {
      errors.name = "Name must be between 2 and 120 characters."
    } else validated.name = input.name.trim()
  } else if (creating) errors.name = "Endpoint name is required."

  if (Object.hasOwn(input, "url")) {
    if (typeof input.url !== "string" || input.url.length > 2048) {
      errors.url = "Provide a valid URL up to 2048 characters."
    } else {
      try {
        ssrfGuard.validateUrl(input.url.trim())
        validated.url = input.url.trim()
      } catch {
        errors.url = "URL must be HTTP(S), use a default port, and contain no credentials, query, or fragment."
      }
    }
  } else if (creating) errors.url = "Endpoint URL is required."

  if (Object.hasOwn(input, "projectId")) {
    if (typeof input.projectId !== "string" || !OBJECT_ID_PATTERN.test(input.projectId)) {
      errors.projectId = "Choose a valid project."
    } else validated.projectId = input.projectId
  } else if (creating) errors.projectId = "A project is required."

  if (Object.hasOwn(input, "method")) {
    if (!METHODS.includes(input.method)) errors.method = "Choose a supported HTTP method."
    else validated.method = input.method
  } else if (creating) validated.method = "GET"

  for (const [field, min, max] of [
    ["expectedStatus", 100, 599],
    ["timeout", 1000, 10000],
    ["intervalMinutes", 5, 1440],
  ]) {
    if (Object.hasOwn(input, field)) {
      if (!Number.isInteger(input[field]) || input[field] < min || input[field] > max) {
        errors[field] = `${field} must be an integer between ${min} and ${max}.`
      } else validated[field] = input[field]
    } else if (creating) {
      validated[field] = field === "expectedStatus" ? 200 : field === "timeout" ? 5000 : 5
    }
  }

  if (Object.hasOwn(input, "isActive")) {
    if (typeof input.isActive !== "boolean") errors.isActive = "isActive must be a boolean."
    else validated.isActive = input.isActive
  }

  if (!creating && Object.keys(validated).length === 0) errors.body = "Provide at least one endpoint field to update."
  if (Object.keys(errors).length) {
    return res.status(400).json({
      success: false,
      message: "Please correct the endpoint details.",
      errors,
    })
  }

  req.validatedEndpoint = validated
  return next()
}

function validateMonitorId(req, res, next) {
  if (!OBJECT_ID_PATTERN.test(req.params.monitorId)) {
    return res.status(400).json({ success: false, message: "Monitored endpoint ID is invalid." })
  }
  return next()
}

function validateIncidentId(req, res, next) {
  if (!OBJECT_ID_PATTERN.test(req.params.incidentId)) {
    return res.status(400).json({ success: false, message: "Incident ID is invalid." })
  }
  return next()
}

function validateMonitorListQuery(req, res, next) {
  const errors = {}
  rejectUnknown(req.query, LIST_FIELDS, errors)
  const page = req.query.page === undefined ? 1 : Number(req.query.page)
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit)
  if (!Number.isInteger(page) || page < 1) errors.page = "Page must be a positive integer."
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) errors.limit = "Limit must be between 1 and 100."
  if (req.query.projectId !== undefined && !OBJECT_ID_PATTERN.test(req.query.projectId)) errors.projectId = "Project ID is invalid."
  if (req.query.isActive !== undefined && !["true", "false"].includes(req.query.isActive)) errors.isActive = "isActive must be true or false."
  if (Object.keys(errors).length) {
    return res.status(400).json({ success: false, message: "Please correct the endpoint filters.", errors })
  }
  req.monitorListQuery = {
    page,
    limit,
    isActive: req.query.isActive === undefined ? undefined : req.query.isActive === "true",
    projectId: req.query.projectId,
  }
  return next()
}

function validatePagination(req, res, next) {
  const page = req.query.page === undefined ? 1 : Number(req.query.page)
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit)
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ success: false, message: "Page must be positive; limit must be between 1 and 100." })
  }
  req.pagination = { page, limit }
  return next()
}

function validateIncidentUpdate(req, res, next) {
  if (!isObject(req.body) || Object.keys(req.body).length !== 1 || !["In Progress", "Resolved"].includes(req.body.status)) {
    return res.status(400).json({
      success: false,
      message: "Only acknowledge (In Progress) or resolve (Resolved) is allowed.",
    })
  }
  req.validatedIncident = { status: req.body.status }
  return next()
}

module.exports = {
  validateIncidentId,
  validateIncidentUpdate,
  validateMonitoredEndpointBody,
  validateMonitorId,
  validateMonitorListQuery,
  validatePagination,
}
