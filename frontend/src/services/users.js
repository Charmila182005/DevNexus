import api from './api'

export async function listUsers(params = {}) {
  const response = await api.get('/auth/users', { params })
  return response.data.data
}

export async function createUser(user) {
  const response = await api.post('/auth/users', user)
  return response.data.data.user
}
