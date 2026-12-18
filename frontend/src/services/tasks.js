import api from './api'

export async function listTasks(params = {}) {
  const response = await api.get('/tasks', { params })
  return response.data.data
}

export async function createTask(task) {
  const response = await api.post('/tasks', task)
  return response.data.data.task
}

export async function updateTaskStatus(taskId, status) {
  const response = await api.patch(`/tasks/${taskId}/status`, { status })
  return response.data.data.task
}
