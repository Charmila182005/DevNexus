import api from './api'

export async function listBugs(params = {}) {
  const response = await api.get('/bugs', { params })
  return response.data.data
}

export async function getBug(bugId) {
  const response = await api.get(`/bugs/${bugId}`)
  return response.data.data.bug
}

export async function createBug(bug) {
  const response = await api.post('/bugs', bug)
  return response.data.data.bug
}

export async function updateBug(bugId, updates) {
  const response = await api.patch(`/bugs/${bugId}`, updates)
  return response.data.data.bug
}
