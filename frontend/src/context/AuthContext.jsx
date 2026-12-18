
import { useEffect, useState } from 'react'
import api from '../services/api'
import AuthStateContext from './AuthStateContext'

function getStoredToken() {
  return localStorage.getItem('devnexus_token') ||
    sessionStorage.getItem('devnexus_token')
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()))

  useEffect(() => {
    const token = getStoredToken()

    if (!token) {
      return
    }

    api.get('/auth/me')
      .then((response) => {
        setUser(response.data.data.user)
      })
      .catch(() => {
        localStorage.removeItem('devnexus_token')
        sessionStorage.removeItem('devnexus_token')
        setUser(null)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  async function login(email, password, rememberMe = false) {
    const response = await api.post('/auth/login', { email, password })
    const { user: authenticatedUser, token } = response.data.data

    localStorage.removeItem('devnexus_token')
    sessionStorage.removeItem('devnexus_token')

    if (rememberMe) {
      localStorage.setItem('devnexus_token', token)
    } else {
      sessionStorage.setItem('devnexus_token', token)
    }

    setUser(authenticatedUser)
    return authenticatedUser
  }

  async function register(name, email, password) {
    await api.post('/auth/register', { name, email, password })
  }

  function logout() {
    localStorage.removeItem('devnexus_token')
    sessionStorage.removeItem('devnexus_token')
    setUser(null)
  }

  return (
    <AuthStateContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthStateContext.Provider>
  )
}
