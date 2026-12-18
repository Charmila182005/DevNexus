import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dashboardLoadError,
  getRoleScopedBugs,
  summarizeTasks,
} from '../src/dashboardMetrics.js'

test('Tester dashboard summaries include only bug reports submitted by that account', () => {
  const testerId = 'tester-1'
  const bugs = [
    { reporter: { _id: testerId }, title: 'Mine' },
    { reporter: 'tester-2', title: 'Another tester' },
  ]

  assert.deepEqual(getRoleScopedBugs('Tester', testerId, bugs), [bugs[0]])
  assert.deepEqual(getRoleScopedBugs('Admin', testerId, bugs), bugs)
  assert.deepEqual(getRoleScopedBugs('Developer', testerId, bugs), bugs)
})

test('task summary uses actual statuses and due dates without inventing empty metrics', () => {
  const now = new Date('2026-12-18T12:00:00.000Z')
  const summary = summarizeTasks([
    { status: 'Completed', dueDate: '2026-12-17T00:00:00.000Z' },
    { status: 'In Progress', dueDate: '2026-12-17T00:00:00.000Z' },
    { status: 'Open', dueDate: '2026-12-19T00:00:00.000Z' },
  ], now)

  assert.equal(summary.taskCompletion, 33)
  assert.equal(summary.overdueTasks.length, 1)
  assert.equal(summary.taskStatusCounts.find(({ status }) => status === 'Open').count, 1)
  assert.equal(summarizeTasks([]).taskCompletion, null)
  assert.equal(summarizeTasks([]).overdueTasks.length, 0)
})

test('dashboard loading reports API throttling and other request failures accurately', () => {
  assert.match(dashboardLoadError({ response: { status: 429 } }), /Too many requests/)
  assert.match(dashboardLoadError({ response: { status: 500 } }), /HTTP 500/)
  assert.match(dashboardLoadError(new Error('offline')), /Unable to reach/)
})
