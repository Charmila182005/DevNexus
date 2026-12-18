
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'

import AppShell from './components/AppShell'
import { AuthProvider } from './context/AuthContext.jsx'
import { useAuth } from './context/useAuth'

import {
  AnalyticsPage,
  ApiMonitoringPage,
  BugDetailPage,
  BugReportsPage,
  DashboardPage,
  IncidentDetailPage,
  IncidentsPage,
  LoginPage,
  MonitorDetailPage,
  ProjectDetailPage,
  ProjectsPage,
  RegistrationPage,
  TasksPage,
} from './pages/Pages'

import './App.css'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <div className="page">Loading your workspace...</div>
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    )
  }

  return children
}

function PublicOnlyRoute() {
  const { user, loading } = useAuth()

  if (loading) {
    return <div className="login-page" role="status">Restoring your session...</div>
  }

  if (user) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegistrationPage />} />
      </Route>

      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:projectId" element={<ProjectDetailPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="bugs" element={<BugReportsPage />} />
        <Route path="bugs/:bugId" element={<BugDetailPage />} />
        <Route path="monitoring" element={<ApiMonitoringPage />} />
        <Route path="monitoring/:monitorId" element={<MonitorDetailPage />} />
        <Route path="incidents" element={<IncidentsPage />} />
        <Route path="incidents/:incidentId" element={<IncidentDetailPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
