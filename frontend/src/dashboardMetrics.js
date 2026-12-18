const TASK_STATUSES = ['Open', 'In Progress', 'Review', 'Completed']

function entityId(value) {
  return value?._id || value?.id || value
}

function sameId(left, right) {
  const leftId = entityId(left)
  const rightId = entityId(right)
  return leftId !== undefined && rightId !== undefined && String(leftId) === String(rightId)
}

export function getRoleScopedBugs(role, userId, bugs) {
  if (role !== 'Tester') return bugs
  return bugs.filter((bug) => sameId(bug.reporter, userId))
}

export function dashboardLoadError(error) {
  const status = error?.response?.status

  if (status === 401) return 'Your session has expired. Sign in again to continue.'
  if (status === 403) return 'You do not have permission to view this dashboard data.'
  if (status === 404) return 'The requested dashboard data is unavailable.'
  if (status === 429) return 'Too many requests. Wait briefly, then retry loading dashboard data.'
  if (!error?.response) return 'Unable to reach the dashboard service. Check your connection.'
  return `Dashboard data request failed with HTTP ${status}. Please retry.`
}

export function summarizeTasks(tasks, now = new Date()) {
  const completedTasks = tasks.filter((task) => task.status === 'Completed')
  const taskStatusCounts = TASK_STATUSES.map((status) => ({
    status,
    count: tasks.filter((task) => task.status === status).length,
  }))

  return {
    completedTasks,
    taskCompletion: tasks.length
      ? Math.round((completedTasks.length / tasks.length) * 100)
      : null,
    overdueTasks: tasks.filter((task) =>
      task.dueDate &&
      new Date(task.dueDate) < now &&
      task.status !== 'Completed'),
    taskStatusCounts,
  }
}
