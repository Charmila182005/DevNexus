import api from './api'

export async function listProjectHealth() {
  const response = await api.get('/projects/health')
  return response.data.data.projects
}

export async function getProjectHealth(projectId) {
  const response = await api.get(`/projects/${projectId}/health`)
  return response.data.data.health
}
