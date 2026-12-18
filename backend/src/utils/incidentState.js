const ACTIVE_STATUSES = ["Open", "In Progress"]
const INCIDENT_STATUSES = [...ACTIVE_STATUSES, "Resolved", "Closed"]

function isValidStatus(status) {
  return INCIDENT_STATUSES.includes(status)
}

function canTransition(currentStatus, newStatus) {
  if (!isValidStatus(currentStatus) || !isValidStatus(newStatus)) return false

  const transitions = {
    Open: ["In Progress", "Resolved", "Closed"],
    "In Progress": ["Open", "Resolved", "Closed"],
    Resolved: ["Open", "Closed"],
    Closed: ["Open"],
  }
  return transitions[currentStatus].includes(newStatus)
}

function getNextStatuses(status) {
  const transitions = {
    Open: ["In Progress", "Resolved", "Closed"],
    "In Progress": ["Open", "Resolved", "Closed"],
    Resolved: ["Open", "Closed"],
    Closed: ["Open"],
  }
  return isValidStatus(status) ? transitions[status] : []
}

function getFailureIncidentUpdate({ endpoint, project, owner, reporter, failureReason, priority }) {
  return {
    $set: {
      project,
      owner,
      failureReason,
      description: `Automated endpoint check failed (${failureReason}).`,
      priority,
    },
    $setOnInsert: {
      endpoint,
      reporter,
      title: "Monitored endpoint is failing",
      status: "Open",
      acknowledgedBy: null,
      acknowledgedAt: null,
      recoveredAt: null,
      resolvedAt: null,
    },
  }
}

function getRecoveryUpdate(now = new Date()) {
  return {
    $set: {
      status: "Resolved",
      recoveredAt: now,
      resolvedAt: now,
    },
  }
}

module.exports = {
  ACTIVE_STATUSES,
  INCIDENT_STATUSES,
  canTransition,
  getFailureIncidentUpdate,
  getNextStatuses,
  getRecoveryUpdate,
  isValidStatus,
}
