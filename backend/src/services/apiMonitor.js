const http = require("node:http")
const https = require("node:https")
const MonitoredEndpoint = require("../models/MonitoredEndpoint")
const MonitorCheck = require("../models/MonitorCheck")
const Incident = require("../models/Incident")
const ssrfGuard = require("../utils/ssrfGuard")
const {
  ACTIVE_STATUSES,
  getFailureIncidentUpdate,
  getRecoveryUpdate,
} = require("../utils/incidentState")

const MAX_RESPONSE_BYTES = 64 * 1024
const MAX_REDIRECTS = 3
const MANUAL_COOLDOWN_MS = 60 * 1000
function classifyNetworkError(error) {
  if (error?.code === "ERR_RESPONSE_TOO_LARGE") return "response_too_large"
  if (error?.code === "ERR_REDIRECT_BLOCKED") return "redirect_blocked"
  if (error?.code === "ERR_DNS_FAILURE") return "dns_failure"
  if (error?.code === "ETIMEDOUT" || error?.code === "ESOCKETTIMEDOUT") return "timeout"
  if (error?.code === "ERR_DESTINATION_BLOCKED") return "destination_blocked"
  return "connection_failure"
}

function makeError(code) {
  const error = new Error(code)
  error.code = code
  return error
}

async function performSingleRequest(parsed, address, method, timeoutMs, remainingMs) {
  const client = parsed.url.protocol === "https:" ? https : http
  const requestTimeout = Math.max(1, Math.min(timeoutMs, remainingMs))

  return new Promise((resolve, reject) => {
    let responseBytes = 0
    let settled = false
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(absoluteTimer)
      if (error) reject(error)
      else resolve(value)
    }
    const absoluteTimer = setTimeout(
      () => request.destroy(makeError("ETIMEDOUT")),
      requestTimeout
    )
    absoluteTimer.unref?.()
    const request = client.request(
      {
        protocol: parsed.url.protocol,
        hostname: parsed.hostname,
        port: parsed.url.port || undefined,
        path: `${parsed.url.pathname}${parsed.url.search}`,
        method,
        headers: {
          Accept: "*/*",
          "User-Agent": "DevNexus-APIWatch/1.0",
          Connection: "close",
        },
        agent: false,
        servername: parsed.family === 6 ? undefined : parsed.hostname,
        lookup(_hostname, options, callback) {
          if (typeof options === "function") {
            callback = options
            options = {}
          }
          if (options?.all) callback(null, [{ address, family: parsed.addressesFamily }])
          else callback(null, address, parsed.addressesFamily)
        },
      },
      (response) => {
        const statusCode = response.statusCode || 0
        const location = [301, 302, 303, 307, 308].includes(statusCode)
          ? response.headers.location
          : undefined

        response.on("data", (chunk) => {
          responseBytes += chunk.length
          if (responseBytes > MAX_RESPONSE_BYTES) {
            response.destroy(makeError("ERR_RESPONSE_TOO_LARGE"))
            request.destroy(makeError("ERR_RESPONSE_TOO_LARGE"))
          }
        })
        response.on("end", () => finish(null, { statusCode, location }))
        response.on("error", (error) => finish(error))
      }
    )

    request.setTimeout(requestTimeout, () => request.destroy(makeError("ETIMEDOUT")))
    request.on("error", (error) => finish(error))
    request.end()
  })
}

function validateRedirectTarget(currentUrl, location) {
  if (typeof location !== "string" || !location.trim()) {
    throw makeError("ERR_REDIRECT_BLOCKED")
  }
  let destination
  try {
    destination = new URL(location, currentUrl)
    ssrfGuard.validateUrl(destination.toString())
  } catch {
    throw makeError("ERR_REDIRECT_BLOCKED")
  }
  if (new URL(currentUrl).protocol === "https:" && destination.protocol !== "https:") {
    throw makeError("ERR_REDIRECT_BLOCKED")
  }
  return destination
}

async function requestWithSafeRedirects(rawUrl, endpoint, startedAt) {
  let currentUrl = rawUrl

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    let destination
    try {
      const remainingMs = endpoint.timeout - (Date.now() - startedAt)
      if (remainingMs <= 0) throw makeError("ETIMEDOUT")
      destination = await ssrfGuard.validateAndResolve(currentUrl, remainingMs)
    } catch (error) {
      if (redirectCount > 0) throw makeError("ERR_REDIRECT_BLOCKED")
      if (["ETIMEDOUT", "ERR_DNS_FAILURE", "ERR_DESTINATION_BLOCKED"].includes(error?.code)) throw error
      throw makeError("ERR_DESTINATION_BLOCKED")
    }

    const remainingMs = endpoint.timeout - (Date.now() - startedAt)
    if (remainingMs <= 0) throw makeError("ETIMEDOUT")

    let result
    const family = destination.addresses[0].family
    const selected = destination.addresses[0]
    destination.addressesFamily = family
    try {
      result = await performSingleRequest(
        destination,
        selected.address,
        endpoint.method || "GET",
        endpoint.timeout,
        remainingMs
      )
    } catch (error) {
      if (error?.code === "ERR_RESPONSE_TOO_LARGE" || error?.code === "ETIMEDOUT") throw error
      throw makeError("ERR_CONNECTION_FAILURE")
    }

    if (![301, 302, 303, 307, 308].includes(result.statusCode)) {
      return result.statusCode
    }
    if (!result.location || redirectCount === MAX_REDIRECTS) {
      throw makeError("ERR_REDIRECT_BLOCKED")
    }

    const nextUrl = validateRedirectTarget(destination.url, result.location)
    currentUrl = nextUrl.toString()
  }

  throw makeError("ERR_REDIRECT_BLOCKED")
}

async function claimCheck(endpointId, { manual = false } = {}) {
  const now = new Date()
  const conditions = {
    _id: endpointId,
    isActive: true,
    deletedAt: null,
    $and: [
      {
        $or: [
          { lastCheckStartedAt: null },
          { lastCheckStartedAt: { $lte: new Date(now.getTime() - MANUAL_COOLDOWN_MS) } },
        ],
      },
    ],
  }
  if (manual) {
    conditions.$and.push({
      $or: [
        { lastManualCheckAt: null },
        { lastManualCheckAt: { $lte: new Date(now.getTime() - MANUAL_COOLDOWN_MS) } },
      ],
    })
  } else {
    conditions.$and.push({
      $or: [{ nextCheckAt: null }, { nextCheckAt: { $lte: now } }],
    })
  }
  const updates = {
    nextCheckAt: new Date(now.getTime() + MANUAL_COOLDOWN_MS),
    lastCheckStartedAt: now,
  }
  if (manual) updates.lastManualCheckAt = now
  return MonitoredEndpoint.findOneAndUpdate(
    conditions,
    { $set: updates },
    { new: true }
  )
}

async function recordIncident(endpoint, failureReason) {
  const priority = endpoint.expectedStatus === 200 ? "High" : "Medium"
  try {
    return await Incident.findOneAndUpdate(
      { endpoint: endpoint._id, status: { $in: ACTIVE_STATUSES } },
      getFailureIncidentUpdate({
        endpoint: endpoint._id,
        project: endpoint.project,
        owner: endpoint.owner,
        reporter: endpoint.owner,
        failureReason,
        priority,
      }),
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    )
  } catch (error) {
    if (error?.code !== 11000) throw error
    return Incident.findOneAndUpdate(
      { endpoint: endpoint._id, status: { $in: ACTIVE_STATUSES } },
      { $set: { failureReason, description: `Automated endpoint check failed (${failureReason}).` } },
      { new: true, runValidators: true }
    )
  }
}

async function resolveActiveIncident(endpointId) {
  return Incident.findOneAndUpdate(
    { endpoint: endpointId, status: { $in: ACTIVE_STATUSES } },
    getRecoveryUpdate(),
    { new: true, runValidators: true }
  )
}

async function monitorEndpoint(endpointId, options = {}) {
  const endpoint = await claimCheck(endpointId, options)
  if (!endpoint) return null

  const startedAt = Date.now()
  let statusCode = null
  let success = false
  let failureReason = null

  try {
    statusCode = await requestWithSafeRedirects(endpoint.url, endpoint, startedAt)
    success = statusCode === endpoint.expectedStatus
    if (!success) failureReason = "unexpected_status"
  } catch (error) {
    failureReason = classifyNetworkError(error)
  }

  const checkedAt = new Date()
  const responseTime = Math.max(0, Date.now() - startedAt)
  const check = await MonitorCheck.create({
    endpoint: endpoint._id,
    statusCode,
    responseTime,
    success,
    failureReason,
    checkedAt,
  })

  await MonitoredEndpoint.updateOne(
    { _id: endpoint._id },
    {
      $set: {
        lastCheckAt: checkedAt,
        lastSuccess: success,
        nextCheckAt: new Date(checkedAt.getTime() + endpoint.intervalMinutes * 60 * 1000),
      },
    }
  )

  if (success) {
    await resolveActiveIncident(endpoint._id)
  } else {
    await recordIncident(endpoint, failureReason)
  }

  return check
}

async function listChecks(endpointId, options = {}) {
  const page = Number(options.page) || 1
  const limit = Math.min(Number(options.limit) || 10, 100)
  const filter = { endpoint: endpointId }
  const [checks, total] = await Promise.all([
    MonitorCheck.find(filter)
      .sort({ checkedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MonitorCheck.countDocuments(filter),
  ])
  return {
    checks,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  }
}

async function getLatestCheck(endpointId) {
  return MonitorCheck.findOne({ endpoint: endpointId }).sort({ checkedAt: -1 }).lean()
}

async function getCheckStats(endpointId) {
  const totalChecks = await MonitorCheck.countDocuments({ endpoint: endpointId })
  const successfulChecks = await MonitorCheck.countDocuments({ endpoint: endpointId, success: true })
  return {
    totalChecks,
    successfulChecks,
    failedChecks: totalChecks - successfulChecks,
    successRate: totalChecks ? Math.round((successfulChecks / totalChecks) * 10000) / 100 : 0,
  }
}

module.exports = {
  MAX_REDIRECTS,
  MAX_RESPONSE_BYTES,
  MANUAL_COOLDOWN_MS,
  classifyNetworkError,
  getLatestCheck,
  getCheckStats,
  listChecks,
  monitorEndpoint,
  requestWithSafeRedirects,
  validateRedirectTarget,
}
