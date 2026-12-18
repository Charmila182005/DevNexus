const test = require("node:test")
const assert = require("node:assert/strict")
const {
  ACTIVE_STATUSES,
  canTransition,
  getFailureIncidentUpdate,
  getRecoveryUpdate,
} = require("../src/utils/incidentState")

test("one active incident per endpoint is the deduplication scope", () => {
  assert.deepEqual(ACTIVE_STATUSES, ["Open", "In Progress"])
  const update = getFailureIncidentUpdate({
    endpoint: "endpoint-id",
    project: "project-id",
    owner: "owner-id",
    reporter: "owner-id",
    failureReason: "timeout",
    priority: "High",
  })

  assert.equal(update.$setOnInsert.endpoint, "endpoint-id")
  assert.equal(update.$setOnInsert.status, "Open")
  assert.equal(update.$set.failureReason, "timeout")
  assert.equal(update.$set.description.includes("timeout"), true)
  assert.equal(Object.hasOwn(update.$set, "status"), false)
})

test("acknowledgement state remains active and can be resolved", () => {
  assert.equal(canTransition("Open", "In Progress"), true)
  assert.equal(canTransition("In Progress", "In Progress"), false)
  assert.equal(canTransition("In Progress", "Resolved"), true)
  assert.equal(canTransition("Resolved", "Resolved"), false)
})

test("successful recovery resolves the active incident and records recovery time", () => {
  const recoveredAt = new Date("2026-01-02T03:04:05.000Z")
  const update = getRecoveryUpdate(recoveredAt)
  assert.deepEqual(update, {
    $set: {
      status: "Resolved",
      recoveredAt,
      resolvedAt: recoveredAt,
    },
  })
})
