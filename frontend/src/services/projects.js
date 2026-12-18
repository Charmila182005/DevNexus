import api from './api'

export async function listProjects(page = 1, limit = 10) {
  const response = await api.get('/projects', { params: { page, limit } })
  return response.data.data
}

export async function getProject(projectId) {
  const response = await api.get(`/projects/${projectId}`)
  return response.data.data.project
}

export async function createProject(project) {
  const response = await api.post('/projects', project)
  return response.data.data.project
}

export async function updateProject(projectId, project) {
  const response = await api.patch(`/projects/${projectId}`, project)
  return response.data.data.project
}

export async function deleteProject(projectId) {
  await api.delete(`/projects/${projectId}`)
}

export async function updateProjectTesters(projectId, testerIds) {
  const response = await api.put(`/projects/${projectId}/testers`, { testerIds })
  return response.data.data.project
}
