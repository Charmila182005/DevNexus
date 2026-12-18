const cron = require("node-cron")
const MonitoredEndpoint = require("../models/MonitoredEndpoint")
const { monitorEndpoint } = require("./apiMonitor")

const MAX_SCHEDULED_CHECKS_PER_TICK = 50
let scheduledTask = null
let tickInProgress = false

async function runScheduledChecks() {
  if (tickInProgress) return 0
  tickInProgress = true
  try {
    const now = new Date()
    const dueEndpoints = await MonitoredEndpoint.find({
      isActive: true,
      deletedAt: null,
      $or: [
        { nextCheckAt: null },
        { nextCheckAt: { $lte: now } },
      ],
    })
      .sort({ nextCheckAt: 1 })
      .limit(MAX_SCHEDULED_CHECKS_PER_TICK)
      .select("_id")
      .lean()

    let checked = 0
    for (const endpoint of dueEndpoints) {
      try {
        const check = await monitorEndpoint(endpoint._id)
        if (check) checked += 1
      } catch {
        // The check service stores only sanitized outcomes; never log target or network details.
      }
    }
    return checked
  } finally {
    tickInProgress = false
  }
}

function startMonitoringScheduler() {
  if (scheduledTask) return false
  scheduledTask = cron.schedule("* * * * *", () => {
    runScheduledChecks().catch(() => {
      // Avoid exposing database or endpoint details in scheduler logs.
    })
  })
  return true
}

function stopMonitoringScheduler() {
  if (!scheduledTask) return false
  scheduledTask.stop()
  scheduledTask = null
  return true
}

module.exports = {
  MAX_SCHEDULED_CHECKS_PER_TICK,
  runScheduledChecks,
  startMonitoringScheduler,
  stopMonitoringScheduler,
}
