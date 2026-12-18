import api from './api'

export async function listMonitors(params = {}) {
  const response = await api.get('/monitors', { params })
  return response.data.data
}

export async function getMonitor(monitorId) {
  const response = await api.get(`/monitors/${monitorId}`)
  return response.data.data.endpoint
}

export async function createMonitor(endpoint) {
  const response = await api.post('/monitors', endpoint)
  return response.data.data.endpoint
}

export async function updateMonitor(monitorId, endpoint) {
  const response = await api.put(`/monitors/${monitorId}`, endpoint)
  return response.data.data.endpoint
}

export async function deleteMonitor(monitorId) {
  await api.delete(`/monitors/${monitorId}`)
}

export async function runMonitorCheck(monitorId) {
  const response = await api.post(`/monitors/${monitorId}/check`)
  return response.data.data.check
}

export async function listMonitorChecks(monitorId, params = {}) {
  const response = await api.get(`/monitors/${monitorId}/checks`, { params })
  return response.data.data
}

export async function getLatestMonitorCheck(monitorId) {
  try {
    const response = await api.get(`/monitors/${monitorId}/latest`)
    return response.data.data.check
  } catch (error) {
    if (error.response?.status === 404) return null
    throw error
  }
}

export async function listIncidents(params = {}) {
  const response = await api.get('/incidents', { params })
  return response.data.data
}

export async function getIncident(incidentId) {
  const response = await api.get(`/incidents/${incidentId}`)
  return response.data.data.incident
}

export async function updateIncident(incidentId, changes) {
  const response = await api.put(`/incidents/${incidentId}`, changes)
  return response.data.data.incident
}
