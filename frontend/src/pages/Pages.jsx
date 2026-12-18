import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/useAuth'
import {
  Activity,
  ArrowRight,
  AlertTriangle,
  Bug,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Command,
  Edit3,
  FolderKanban,
  Gauge,
  ListTodo,
  Plus,
  RefreshCw,
  ShieldCheck,
  Signal,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeading,
  Panel,
  SectionHeading,
  StatCard,
} from '../components/UI'
import {
  createProject as createProjectRequest,
  deleteProject as deleteProjectRequest,
  getProject as getProjectRequest,
  listProjects,
  updateProjectTesters as updateProjectTestersRequest,
  updateProject as updateProjectRequest,
} from '../services/projects'
import {
  createBug as createBugRequest,
  getBug as getBugRequest,
  listBugs,
  updateBug as updateBugRequest,
} from '../services/bugs'
import {
  createMonitor as createMonitorRequest,
  deleteMonitor as deleteMonitorRequest,
  getIncident as getIncidentRequest,
  getLatestMonitorCheck,
  getMonitor as getMonitorRequest,
  listIncidents,
  listMonitorChecks,
  listMonitors,
  runMonitorCheck,
  updateIncident as updateIncidentRequest,
  updateMonitor as updateMonitorRequest,
} from '../services/monitoring'
import {
  getProjectHealth as getProjectHealthRequest,
  listProjectHealth,
} from '../services/projectHealth'
import {
  createTask as createTaskRequest,
  listTasks as listTasksRequest,
  updateTaskStatus as updateTaskStatusRequest,
} from '../services/tasks'
import { createUser, listUsers } from '../services/users'
import { dashboardLoadError, getRoleScopedBugs, summarizeTasks } from '../dashboardMetrics'

function ActionButton({ children, secondary = false, ...props }) {
  return <button className={`button ${secondary ? 'button-secondary' : 'button-primary'}`} {...props}>{children}</button>
}

function Metric({ value, suffix }) {
  return <>{value}{suffix && <span className="value-suffix">{suffix}</span>}</>
}

function getLoginErrorMessage(error) {
  const status = error.response?.status

  if (status === 401) {
    return 'Email or password is incorrect.'
  }

  if (status === 429) {
    return 'Too many sign-in attempts. Please wait a moment and try again.'
  }

  if (status === 400) {
    return 'Please check your email and password, then try again.'
  }

  if (!error.response) {
    return 'Unable to reach the sign-in service. Check your connection and try again.'
  }

  return 'Unable to sign in right now. Please try again later.'
}

function getRegistrationErrorMessage(error) {
  const status = error.response?.status

  if (status === 409) {
    return 'An account with this email already exists. Try signing in instead.'
  }

  if (status === 429) {
    return 'Too many registration attempts. Please wait a moment and try again.'
  }

  if (status === 400) {
    return 'Some of your details were not accepted. Check the requirements and try again.'
  }

  if (!error.response) {
    return 'Unable to reach the registration service. Check your connection and try again.'
  }

  return 'Unable to create your account right now. Please try again later.'
}

function getRegistrationValidationErrors({ name, email, password, confirmPassword }) {
  const errors = {}
  const trimmedName = name.trim()

  if (trimmedName.length < 2 || trimmedName.length > 80) {
    errors.name = 'Enter a name between 2 and 80 characters.'
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().length > 254) {
    errors.email = 'Enter a valid email address.'
  }

  if (password.length < 8) {
    errors.password = 'Use at least 8 characters.'
  } else if (new TextEncoder().encode(password).length > 72) {
    errors.password = 'Password must be no more than 72 UTF-8 bytes.'
  }

  if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return errors
}

function ProjectMark({ project, large = false }) {
  const initials = project.initials || project.name?.slice(0, 2).toUpperCase() || 'PR'
  const color = project.color || 'violet'
  return <span className={`project-mark project-${color} ${large ? 'project-mark-large' : ''}`}>{initials}</span>
}

function projectErrorMessage(error, action) {
  const status = error.response?.status

  if (status === 401) return 'Your session has expired. Sign in again to continue.'
  if (status === 403) return 'You do not have permission to perform this action.'
  if (status === 404) return 'This project could not be found or is no longer available.'
  if (status === 400) return 'Check the project details and try again.'
  if (status === 429) return 'Too many requests. Wait briefly, then retry loading projects.'
  if (!error.response) return 'Unable to reach the project service. Check your connection.'
  return `Unable to ${action} the project right now. Please try again later.`
}

function userErrorMessage(error, action) {
  const status = error.response?.status

  if (status === 401) return 'Your session has expired. Sign in again to continue.'
  if (status === 403) return 'Only an Admin can manage workspace accounts.'
  if (status === 409) return 'An account with this email already exists.'
  if (status === 400) return 'Check the account details and try again.'
  if (!error.response) return 'Unable to reach the account service. Check your connection.'
  return `Unable to ${action} workspace accounts right now. Please try again later.`
}

function taskErrorMessage(error, action) {
  const status = error.response?.status

  if (status === 401) return 'Your session has expired. Sign in again to continue.'
  if (status === 403) return 'You do not have permission to perform this task action.'
  if (status === 404) return 'The task or project is unavailable.'
  if (status === 400) return 'Check the task details and try again.'
  if (!error.response) return 'Unable to reach the task service. Check your connection.'
  return `Unable to ${action} task data right now. Please try again later.`
}

function canManageProject(user, project) {
  if (!user || !project) return false
  const role = user.role
  const ownerId = project.owner?._id || project.owner?.id || project.owner
  const userId = user._id || user.id
  return role === 'Admin' || (role === 'Developer' && ownerId === userId)
}

function getProjectHealthErrorMessage(error) {
  const status = error.response?.status

  if (status === 401) return 'Your session has expired. Sign in again to continue.'
  if (status === 403) return 'You do not have permission to view this project health data.'
  if (status === 404) return 'This project health report is unavailable.'
  if (status === 429) return 'Too many requests. Wait briefly, then retry loading project health.'
  if (!error.response) return 'Unable to reach the project health service. Check your connection.'
  return 'Unable to load project health right now. Please try again later.'
}

function useProjectHealthList() {
  const [requestVersion, setRequestVersion] = useState(0)
  const [result, setResult] = useState({ version: -1, items: [], error: '' })

  useEffect(() => {
    let active = true

    listProjectHealth()
      .then((result) => {
        if (active) setResult({ version: requestVersion, items: result, error: '' })
      })
      .catch((requestError) => {
        if (active) setResult({
          version: requestVersion,
          items: [],
          error: getProjectHealthErrorMessage(requestError),
        })
      })

    return () => {
      active = false
    }
  }, [requestVersion])

  const currentResult = result.version === requestVersion

  return {
    items: currentResult ? result.items : [],
    loading: !currentResult,
    error: currentResult ? result.error : '',
    retry: () => setRequestVersion((version) => version + 1),
  }
}

function getPortfolioHealthSummary(items) {
  const scores = items
    .map((item) => item.health?.overallScore)
    .filter((score) => Number.isFinite(score))
  const projectCount = items.length

  return {
    score: scores.length
      ? Math.round(scores.reduce((total, score) => total + score, 0) / scores.length)
      : null,
    scoredProjectCount: scores.length,
    projectCount,
    coveragePercentage: projectCount
      ? Math.round((scores.length / projectCount) * 100)
      : 0,
  }
}


function getEntityId(value) {
  return value?._id || value?.id || value
}

function sameEntityId(left, right) {
  const leftId = getEntityId(left)
  const rightId = getEntityId(right)
  return leftId !== undefined && rightId !== undefined && String(leftId) === String(rightId)
}

async function getAllDashboardBugs() {
  const limit = 100
  const firstPage = await listBugs({ page: 1, limit })
  const allBugs = [...firstPage.bugs]

  for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
    const result = await listBugs({ page, limit })
    allBugs.push(...result.bugs)
  }

  return allBugs
}

async function getAllDashboardMonitors() {
  const limit = 100
  const firstPage = await listMonitors({ page: 1, limit })
  const allEndpoints = [...firstPage.endpoints]

  for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
    const result = await listMonitors({ page, limit })
    allEndpoints.push(...result.endpoints)
  }

  return allEndpoints
}

async function getAllDashboardIncidents() {
  const limit = 100
  const firstPage = await listIncidents({ page: 1, limit })
  const allIncidents = [...firstPage.incidents]

  for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
    const result = await listIncidents({ page, limit })
    allIncidents.push(...result.incidents)
  }

  return allIncidents
}

function useRoleDashboardData(role, userId) {
  const [requestVersion, setRequestVersion] = useState(0)
  const [state, setState] = useState({
    loading: true,
    projects: [],
    tasks: [],
    bugs: [],
    monitors: [],
    incidents: [],
    userSummary: {},
    errors: {},
  })

  useEffect(() => {
    let active = true

    async function load() {
      setState({
        loading: true,
        projects: [],
        tasks: [],
        bugs: [],
        monitors: [],
        incidents: [],
        userSummary: {},
        errors: {},
      })

      const requests = { projects: getAllAccessibleProjects() }
      if (role === 'Admin') {
        requests.tasks = getAllTasks()
        requests.bugs = getAllDashboardBugs()
        requests.monitors = getAllDashboardMonitors()
        requests.incidents = getAllDashboardIncidents()
        requests.users = listUsers({ page: 1, limit: 1 })
      } else if (role === 'Developer') {
        requests.tasks = getAllTasks()
        requests.bugs = getAllDashboardBugs()
        requests.monitors = getAllDashboardMonitors()
      } else if (role === 'Tester') {
        requests.bugs = getAllDashboardBugs()
      }

      const entries = await Promise.all(
        Object.entries(requests).map(async ([key, request]) => {
          try {
            return [key, { items: await request, error: '' }]
          } catch (error) {
            return [key, { items: [], error: dashboardLoadError(error) }]
          }
        })
      )

      if (!active) return

      const result = Object.fromEntries(entries)
      setState({
        loading: false,
        projects: result.projects.items,
        tasks: result.tasks?.items || [],
        bugs: result.bugs?.items || [],
        monitors: result.monitors?.items || [],
        incidents: result.incidents?.items || [],
        userSummary: result.users?.items?.roleCounts || {},
        errors: Object.fromEntries(
          Object.entries(result).filter(([, value]) => value.error).map(([key, value]) => [key, value.error])
        ),
      })
    }

    load()
    return () => {
      active = false
    }
  }, [requestVersion, role, userId])

  return {
    ...state,
    retry: () => setRequestVersion((version) => version + 1),
  }
}

function healthStatusLabel(status) {
  if (status === 'complete') return 'Complete'
  if (status === 'partial') return 'Partial'
  if (status === 'insufficient_data') return 'Insufficient data'
  return 'Unavailable'
}

function healthStatusTone(status) {
  if (status === 'complete') return 'green'
  if (status === 'partial') return 'amber'
  if (status === 'insufficient_data') return 'slate'
  return 'red'
}

function formatComponentScore(score) {
  if (!Number.isFinite(score)) return 'Missing data'
  return `${Number.isInteger(score) ? score : score.toFixed(1)}%`
}

function HealthComponentScores({ components }) {
  const rows = [
    {
      key: 'tasks',
      label: 'Tasks',
      details: (component) => `${component.completedCount} of ${component.sampleCount} completed`,
      missing: () => 'No tasks to score',
    },
    {
      key: 'bugs',
      label: 'Unresolved bugs',
      details: (component) => `${component.unresolvedCount} unresolved of ${component.sampleCount} total`,
      missing: () => 'No bug data available',
    },
    {
      key: 'apiAvailability',
      label: 'API availability',
      details: (component) => `${component.endpointsWithChecks} of ${component.activeEndpointCount} monitors · ${component.sampleCount} checks`,
      missing: (component) => component.activeEndpointCount
        ? 'No checks in the last 30 days'
        : 'No active monitors',
    },
  ]

  return (
    <div className="health-component-grid">
      {rows.map(({ key, label, details, missing }) => {
        const component = components?.[key]
        const available = component?.available === true && Number.isFinite(component.score)
        const score = available ? component.score : null

        return (
          <div className="health-component" key={key}>
            <div className="health-component-heading">
              <span>{label}</span>
              <strong>{formatComponentScore(score)}</strong>
            </div>
            <div className={`health-component-track ${available ? '' : 'health-component-track-empty'}`}>
              {available && <span style={{ width: `${Math.min(100, Math.max(0, score))}%` }} />}
            </div>
            <small>{available ? details(component) : missing(component || {})}</small>
          </div>
        )
      })}
    </div>
  )
}

function ProjectHealthCard({ item, showProjectLink = true }) {
  const { project, health } = item
  const hasOverallScore = Number.isFinite(health?.overallScore)
  const projectHeading = (
    <>
      <ProjectMark project={project} />
      <span className="health-project-name">
        <strong>{project.name}</strong>
        <small>Coverage {health.coveragePercentage}%</small>
      </span>
    </>
  )

  return (
    <article className="health-project-card">
      {project && (
        <div className="health-project-heading">
          {showProjectLink
            ? <Link to={`/projects/${project._id}`}>{projectHeading}</Link>
            : projectHeading}
        </div>
      )}
      <div className="health-project-summary">
        <div>
          <span>Overall score</span>
          <strong>{hasOverallScore ? `${health.overallScore}/100` : 'No overall score'}</strong>
        </div>
        <Badge tone={healthStatusTone(health.status)}>{healthStatusLabel(health.status)}</Badge>
        <span className="health-project-coverage">Formula coverage <strong>{health.coveragePercentage}%</strong></span>
      </div>
      <HealthComponentScores components={health.components} />
    </article>
  )
}

function ProjectHealthList({ items, loading, error, retry, emptyMessage }) {
  if (loading) return <LoadingState label="Loading project health…" />
  if (error) {
    return (
      <div className="health-load-error">
        <ErrorState message={error} />
        <button className="button button-secondary" type="button" onClick={retry}>Retry</button>
      </div>
    )
  }
  if (items.length === 0) {
    return <EmptyState title="No projects available" description={emptyMessage} />
  }

  return (
    <div className="health-project-list">
      {items.map((item) => (
        item.health
          ? <ProjectHealthCard item={item} key={item.project._id} />
          : <ErrorState message="A project health report was missing from the response." key={item.project._id} />
      ))}
    </div>
  )
}

function getBugErrorMessage(error, action) {
  const status = error.response?.status

  if (status === 401) return 'Your session has expired. Sign in again to continue.'
  if (status === 403) return 'You do not have permission to perform this action.'
  if (status === 404) return 'The project or bug report is unavailable.'
  if (status === 400) return 'Check the bug report details and try again.'
  if (!error.response) return 'Unable to reach the bug report service. Check your connection.'
  return `Unable to ${action} the bug report right now. Please try again later.`
}

function canManageBug(user, bug) {
  return ['Admin', 'Developer'].includes(user?.role) && canManageProject(user, bug?.project)
}

function severityTone(severity) {
  return {
    Critical: 'red',
    High: 'amber',
    Medium: 'blue',
    Low: 'slate',
  }[severity] || 'slate'
}

const bugStatuses = ['Open', 'In Progress', 'Resolved', 'Closed']
const bugSeverities = ['Critical', 'High', 'Medium', 'Low']
const reproFieldLabels = {
  description: 'Detailed description',
  stepsToReproduce: 'Reproduction steps',
  expectedResult: 'Expected result',
  actualResult: 'Actual result',
  environment: 'Environment information',
  project: 'Project association',
}

function ProjectForm({ project, onCancel, onSubmit, submitting, error }) {
  const [values, setValues] = useState(() => ({
    name: project?.name || '',
    description: project?.description || '',
    status: project?.status || 'Planning',
    priority: project?.priority || 'Medium',
    startDate: project?.startDate ? project.startDate.slice(0, 10) : '',
    targetDate: project?.targetDate ? project.targetDate.slice(0, 10) : '',
  }))

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const payload = {
      name: String(formData.get('name') || '').trim(),
      description: String(formData.get('description') || '').trim(),
      status: formData.get('status'),
      priority: formData.get('priority'),
      startDate: formData.get('startDate') || null,
      targetDate: formData.get('targetDate') || null,
    }

    if (payload.targetDate && payload.startDate && payload.targetDate < payload.startDate) {
      form.elements.targetDate.setCustomValidity('Target date cannot be before start date.')
      form.elements.targetDate.reportValidity()
      return
    }

    onSubmit(payload)
  }

  return (
    <Panel title={project ? 'Edit project' : 'Create project'} subtitle="Project details can be updated later.">
      <form className="project-form" onSubmit={handleSubmit}>
        <div className="project-form-grid">
          <label className="project-field project-field-wide">
            <span>Project name</span>
            <input name="name" value={values.name} onChange={updateField} minLength={2} maxLength={120} required autoFocus />
          </label>
          <label className="project-field project-field-wide">
            <span>Description</span>
            <textarea name="description" value={values.description} onChange={updateField} maxLength={2000} rows={3} />
          </label>
          <label className="project-field">
            <span>Status</span>
            <select name="status" value={values.status} onChange={updateField}>
              {['Planning', 'Active', 'On hold', 'Completed', 'Archived'].map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label className="project-field">
            <span>Priority</span>
            <select name="priority" value={values.priority} onChange={updateField}>
              {['Low', 'Medium', 'High', 'Critical'].map((priority) => <option key={priority}>{priority}</option>)}
            </select>
          </label>
          <label className="project-field">
            <span>Start date</span>
            <input type="date" name="startDate" value={values.startDate} onChange={updateField} />
          </label>
          <label className="project-field">
            <span>Target date</span>
            <input
              type="date"
              name="targetDate"
              value={values.targetDate}
              onChange={(event) => {
                event.target.setCustomValidity('')
                updateField(event)
              }}
            />
          </label>
        </div>
        {error && <ErrorState message={error} />}
        <div className="project-form-actions">
          <button type="button" className="button button-secondary" onClick={onCancel} disabled={submitting}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={submitting}>
            {submitting ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </button>
        </div>
      </form>
    </Panel>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const projectHealth = useProjectHealthList()
  const role = user?.role
  const userId = getEntityId(user)
  const dashboardData = useRoleDashboardData(role, userId)
  const now = new Date()
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now).toUpperCase()
  const canCreateProject = role === 'Admin' || role === 'Developer'
  const ownedOrAccessibleProjects = dashboardData.projects
  const roleHealthItems = projectHealth.items
  const rolePortfolio = getPortfolioHealthSummary(roleHealthItems)
  const roleBugs = getRoleScopedBugs(role, userId, dashboardData.bugs)
  const roleTasks = dashboardData.tasks
  const roleMonitors = dashboardData.monitors
  const roleIncidents = dashboardData.incidents
  const userRoleCounts = dashboardData.userSummary
  const workspaceUserCount = Object.values(userRoleCounts).reduce((total, count) => total + count, 0)
  const unresolvedBugs = roleBugs.filter((bug) => !['Resolved', 'Closed'].includes(bug.status))
  const activeIncidents = roleIncidents.filter((incident) => ['Open', 'In Progress'].includes(incident.status))
  const activeMonitors = roleMonitors.filter((endpoint) => endpoint.isActive)
  const monitorStatus = (endpoint) => !endpoint.isActive
    ? 'Paused'
    : endpoint.lastSuccess === true
      ? 'Operational'
      : endpoint.lastSuccess === false
        ? 'Degraded'
        : 'No checks yet'
  const monitorPulse = (endpoint) => !endpoint.isActive || endpoint.lastSuccess == null
    ? 'pulse-neutral'
    : endpoint.lastSuccess === false
      ? 'pulse-warn'
      : ''
  const {
    completedTasks,
    taskCompletion,
    overdueTasks,
    taskStatusCounts,
  } = summarizeTasks(roleTasks, now)
  const severityCounts = ['Critical', 'High', 'Medium', 'Low'].map((severity) => ({
    severity,
    count: roleBugs.filter((bug) => bug.severity === severity).length,
  }))
  const bugStatusCounts = ['Open', 'In Progress', 'Resolved', 'Closed'].map((status) => ({
    status,
    count: roleBugs.filter((bug) => bug.status === status).length,
  }))
  const projectStatusCounts = ['Planning', 'Active', 'On hold', 'Completed', 'Archived'].map((status) => ({
    status,
    count: ownedOrAccessibleProjects.filter((project) => project.status === status).length,
  }))
  const reproScores = roleBugs
    .map((bug) => bug.reproScore?.score)
    .filter((score) => Number.isFinite(score))
  const averageReproScore = reproScores.length
    ? Math.round(reproScores.reduce((total, score) => total + score, 0) / reproScores.length)
    : null
  const hasDashboardError = Object.keys(dashboardData.errors).length > 0
  const roleDescription = role === 'Admin'
    ? 'Workspace-wide projects, incidents, bugs, and API monitoring.'
    : role === 'Developer'
      ? 'Your projects, tasks, bugs, health, and API monitoring.'
      : role === 'Tester'
        ? dashboardData.projects.length === 0 && !dashboardData.loading && !dashboardData.errors.projects
          ? 'Review submitted bug reports and test findings.'
          : 'Your accessible projects and reported bugs.'
        : 'Your accessible workspace overview.'
  const roleTitle = role === 'Admin'
    ? 'Admin workspace overview'
    : role === 'Developer'
      ? 'Developer dashboard'
      : role === 'Tester'
        ? 'Tester quality dashboard'
        : 'Workspace dashboard'

  return (
    <div className="page">
      <PageHeading
        eyebrow={role === 'Admin' ? 'ADMIN CONSOLE' : role === 'Developer' ? 'DEV PULSE' : role === 'Tester' ? 'QUALITY ASSURANCE' : dateLabel}
        title={roleTitle}
        description={roleDescription}
        action={<>
          {hasDashboardError && (
            <ActionButton secondary onClick={dashboardData.retry}>
              <RefreshCw size={15} /> Retry data
            </ActionButton>
          )}
          {role === 'Admin' && (
            <ActionButton secondary onClick={() => navigate('/incidents')}>
              <AlertTriangle size={15} /> Incidents
            </ActionButton>
          )}
              {role === 'Admin' && (
                <ActionButton secondary onClick={() => navigate('/users')}>
                  <Users size={15} /> Manage users
                </ActionButton>
              )}
          {role === 'Tester' && (
            <Link className="button button-primary" to="/bugs" state={{ openCreate: true }}>
              <Plus size={16} /> Report a bug
            </Link>
          )}
          {canCreateProject && (
            <ActionButton onClick={() => navigate('/projects', { state: { openCreate: true } })}>
              <Plus size={16} /> New project
            </ActionButton>
          )}
          {role === 'Admin' && (
            <ActionButton secondary onClick={() => navigate('/tasks', { state: { openCreate: true } })}>
              <Plus size={16} /> New task
            </ActionButton>
          )}
          {role === 'Developer' && (
            <ActionButton secondary onClick={() => navigate('/tasks', { state: { openCreate: true } })}>
              <Plus size={16} /> New task
            </ActionButton>
          )}
        </>}
      />

      {role === 'Admin' && (
        <section className="stats-grid">
          <StatCard label="Workspace projects" value={dashboardData.loading || dashboardData.errors.projects ? '—' : ownedOrAccessibleProjects.length} note={dashboardData.loading ? 'Loading projects' : dashboardData.errors.projects ? dashboardData.errors.projects : 'All accessible projects'} icon={FolderKanban} tone="violet" />
          <StatCard label="Active projects" value={dashboardData.loading || dashboardData.errors.projects ? '—' : ownedOrAccessibleProjects.filter((project) => project.status === 'Active').length} note={dashboardData.loading ? 'Loading projects' : dashboardData.errors.projects ? dashboardData.errors.projects : 'Currently marked active'} icon={CheckCircle2} tone="green" />
          <StatCard label="Mean project health" value={projectHealth.loading || projectHealth.error || rolePortfolio.score === null ? '—' : <Metric value={rolePortfolio.score} suffix="/100" />} note={projectHealth.loading ? 'Loading project health' : projectHealth.error ? projectHealth.error : `${rolePortfolio.scoredProjectCount} of ${rolePortfolio.projectCount} scored`} icon={Gauge} tone="violet" />
          <StatCard label="Unresolved bugs" value={dashboardData.loading || dashboardData.errors.bugs ? '—' : unresolvedBugs.length} note={dashboardData.loading ? 'Loading bug reports' : dashboardData.errors.bugs ? dashboardData.errors.bugs : 'Across workspace projects'} icon={Bug} tone="red" />
          <StatCard label="Active incidents" value={dashboardData.loading || dashboardData.errors.incidents ? '—' : activeIncidents.length} note={dashboardData.loading ? 'Loading incidents' : dashboardData.errors.incidents ? dashboardData.errors.incidents : 'Open or in progress'} icon={AlertTriangle} tone="orange" />
          <StatCard label="Active API monitors" value={dashboardData.loading || dashboardData.errors.monitors ? '—' : activeMonitors.length} note={dashboardData.loading ? 'Loading monitors' : dashboardData.errors.monitors ? dashboardData.errors.monitors : `${roleMonitors.length} total endpoints`} icon={Activity} tone="blue" />
          <StatCard label="Workspace tasks" value={dashboardData.loading || dashboardData.errors.tasks ? '—' : roleTasks.length} note={dashboardData.loading ? 'Loading tasks' : dashboardData.errors.tasks ? dashboardData.errors.tasks : `${completedTasks.length} completed`} icon={ListTodo} tone="green" />
          <StatCard label="Workspace users" value={dashboardData.loading || dashboardData.errors.users ? '—' : workspaceUserCount} note={dashboardData.loading ? 'Loading users' : dashboardData.errors.users ? dashboardData.errors.users : `${userRoleCounts.Developer || 0} developers · ${userRoleCounts.Tester || 0} testers`} icon={Users} tone="violet" />
        </section>
      )}

      {role === 'Developer' && (
        <section className="stats-grid">
          <StatCard label="My projects" value={dashboardData.loading || dashboardData.errors.projects ? '—' : ownedOrAccessibleProjects.length} note={dashboardData.loading ? 'Loading projects' : dashboardData.errors.projects ? dashboardData.errors.projects : 'Projects you own'} icon={FolderKanban} tone="violet" />
          <StatCard label="Task completion" value={dashboardData.loading || dashboardData.errors.tasks ? '—' : taskCompletion === null ? '—' : <Metric value={taskCompletion} suffix="%" />} note={dashboardData.loading ? 'Loading tasks' : dashboardData.errors.tasks ? dashboardData.errors.tasks : `${completedTasks.length} of ${roleTasks.length} tasks completed`} icon={CheckCircle2} tone="green" />
          <StatCard label="Unresolved project bugs" value={dashboardData.loading || dashboardData.errors.bugs ? '—' : unresolvedBugs.length} note={dashboardData.loading ? 'Loading bugs' : dashboardData.errors.bugs ? dashboardData.errors.bugs : 'Open or in progress'} icon={Bug} tone="orange" />
          <StatCard label="Active API monitors" value={dashboardData.loading || dashboardData.errors.monitors ? '—' : activeMonitors.length} note={dashboardData.loading ? 'Loading monitors' : dashboardData.errors.monitors ? dashboardData.errors.monitors : 'For your projects'} icon={Activity} tone="blue" />
          <StatCard label="Overdue tasks" value={dashboardData.loading || dashboardData.errors.tasks ? '—' : overdueTasks.length} note={dashboardData.loading ? 'Loading tasks' : dashboardData.errors.tasks ? dashboardData.errors.tasks : 'Past due and not completed'} icon={Clock3} tone="red" />
        </section>
      )}

      {role === 'Tester' && (
        <section className="stats-grid">
          <StatCard label="Accessible projects" value={dashboardData.loading || dashboardData.errors.projects ? '—' : ownedOrAccessibleProjects.length} note={dashboardData.loading ? 'Loading projects' : dashboardData.errors.projects ? dashboardData.errors.projects : 'Projects returned by your account access'} icon={FolderKanban} tone="violet" />
          <StatCard label="My bug reports" value={dashboardData.loading || dashboardData.errors.bugs ? '—' : roleBugs.length} note={dashboardData.loading ? 'Loading reports' : dashboardData.errors.bugs ? dashboardData.errors.bugs : 'Reported by you'} icon={Bug} tone="orange" />
          <StatCard label="Open reports" value={dashboardData.loading || dashboardData.errors.bugs ? '—' : roleBugs.filter((bug) => bug.status === 'Open' || bug.status === 'In Progress').length} note={dashboardData.loading ? 'Loading reports' : dashboardData.errors.bugs ? dashboardData.errors.bugs : 'Open or in progress'} icon={AlertTriangle} tone="red" />
          <StatCard label="Average ReproScore" value={dashboardData.loading || dashboardData.errors.bugs || averageReproScore === null ? '—' : <Metric value={averageReproScore} suffix="/100" />} note={dashboardData.loading ? 'Loading scores' : dashboardData.errors.bugs ? dashboardData.errors.bugs : averageReproScore === null ? 'No scored reports' : `Across ${reproScores.length} reports`} icon={Gauge} tone="blue" />
        </section>
      )}

      {(role === 'Admin' || role === 'Developer' || role === 'Tester') && (
        <div className="dashboard-grid">
          <Panel
            title={role === 'Admin' ? 'Workspace project health' : role === 'Developer' ? 'My project health' : 'Accessible project health'}
            subtitle="Current Health v1 scores for the projects in this view"
            action={<Link className="panel-link" to="/projects">All projects <ArrowRight size={14} /></Link>}
          >
            {projectHealth.loading ? (
              <LoadingState label="Loading project health…" />
            ) : projectHealth.error ? (
              <div className="health-load-error">
                <ErrorState message={projectHealth.error} />
                <button className="button button-secondary" type="button" onClick={projectHealth.retry}>Retry</button>
              </div>
            ) : (
              <>
                <div className="health-summary">
                  <div><strong>{rolePortfolio.score ?? '—'}</strong>{rolePortfolio.score === null ? null : <span>/100 mean</span>}</div>
                </div>
                <p className="health-summary-note">{rolePortfolio.scoredProjectCount} of {rolePortfolio.projectCount} projects scored · {rolePortfolio.coveragePercentage}% project coverage</p>
                <ProjectHealthList
                  items={roleHealthItems}
                  loading={false}
                  error=""
                  retry={projectHealth.retry}
                  emptyMessage={role === 'Tester' && ownedOrAccessibleProjects.length === 0
                    ? 'No projects are currently accessible to this tester account.'
                    : 'No projects are available in this view.'}
                />
              </>
            )}
          </Panel>

          {role === 'Tester' ? (
            <Panel title="Bug status and severity" subtitle="Breakdown for your submitted bug reports">
              {dashboardData.loading ? <LoadingState label="Loading bug reports…" /> : dashboardData.errors.bugs ? (
                <ErrorState message={dashboardData.errors.bugs} />
              ) : (
                <div className="project-overview-list">
                  {roleBugs.length === 0 && (
                    <p className="health-summary-note">No bug reports have been submitted from this account.</p>
                  )}
                  {bugStatusCounts.map(({ status, count }) => (
                    <div className="project-overview-row" key={status}>
                      <div className="project-overview-info">
                        <strong>{status}</strong>
                        <span>{count} {count === 1 ? 'report' : 'reports'}</span>
                      </div>
                      <Badge>{status}</Badge>
                    </div>
                  ))}
                  {severityCounts.map(({ severity, count }) => (
                    <div className="project-overview-row" key={severity}>
                      <div className="project-overview-info">
                        <strong>{severity}</strong>
                        <span>{count} {count === 1 ? 'report' : 'reports'}</span>
                      </div>
                      <Badge tone={severity === 'Critical' ? 'red' : severity === 'High' ? 'amber' : severity === 'Low' ? 'slate' : 'blue'}>{severity}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          ) : (
            <Panel
              title="Project summary"
              subtitle={role === 'Admin' ? 'Workspace projects' : 'Projects you own'}
              action={<Link className="panel-link" to="/projects">View <ArrowRight size={14} /></Link>}
            >
              {dashboardData.loading ? <LoadingState label="Loading projects…" /> : dashboardData.errors.projects ? (
                <ErrorState message={dashboardData.errors.projects} />
              ) : ownedOrAccessibleProjects.length === 0 ? (
                <EmptyState title="No projects available" description="No projects are available in this role view." />
              ) : (
                <>
                  {role === 'Admin' && (
                    <div className="project-overview-list">
                      {projectStatusCounts.map(({ status, count }) => (
                        <div className="project-overview-row" key={status}>
                          <div className="project-overview-info"><strong>{status}</strong></div>
                          <Badge>{count}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="project-overview-list">
                    {ownedOrAccessibleProjects.slice(0, 5).map((project) => {
                      const health = roleHealthItems.find((item) => sameEntityId(item.project, project))?.health
                      return (
                        <Link className="project-overview-row" to={`/projects/${getEntityId(project)}`} key={getEntityId(project)}>
                          <ProjectMark project={project} />
                          <div className="project-overview-info">
                            <strong>{project.name}</strong>
                            <span>{project.status || 'Status unavailable'}</span>
                          </div>
                          <div className="mini-health">
                            <span className="mini-health-track"><span style={{ width: `${Number.isFinite(health?.overallScore) ? health.overallScore : 0}%` }} /></span>
                            <b>{Number.isFinite(health?.overallScore) ? health.overallScore : '—'}</b>
                          </div>
                        </Link>
                      )
                    })}
                  </div>
                </>
              )}
            </Panel>
          )}
        </div>
      )}

      <div className="dashboard-grid lower-grid">
        {role === 'Tester' ? (
          <Panel title="My bug reports" subtitle="Reports submitted to accessible projects" action={<Link className="panel-link" to="/bugs">View all <ArrowRight size={14} /></Link>}>
            {dashboardData.loading ? <LoadingState label="Loading bug reports…" /> : dashboardData.errors.bugs ? (
              <ErrorState message={dashboardData.errors.bugs} />
            ) : (
              <DataTable columns={['Report', 'Project', 'Severity', 'Status', 'ReproScore']} emptyMessage="You have not submitted any bug reports.">
                {roleBugs.slice(0, 8).map((bug) => (
                  <tr key={getEntityId(bug)}>
                    <td><Link to={`/bugs/${getEntityId(bug)}`}><strong>{bug.title}</strong></Link></td>
                    <td>{bug.project?.name || 'Unavailable'}</td>
                    <td><Badge tone={bug.severity === 'Critical' ? 'red' : bug.severity === 'High' ? 'amber' : bug.severity === 'Low' ? 'slate' : 'blue'}>{bug.severity}</Badge></td>
                    <td><Badge>{bug.status}</Badge></td>
                    <td>{Number.isFinite(bug.reproScore?.score) ? `${bug.reproScore.score}/100` : '—'}</td>
                  </tr>
                ))}
              </DataTable>
            )}
          </Panel>
        ) : (
          <Panel title={role === 'Admin' ? 'Workspace bugs' : 'Project bugs'} subtitle="Unresolved reports for this role view" action={<Link className="panel-link" to="/bugs">View all <ArrowRight size={14} /></Link>}>
            {role === 'Admin' && !dashboardData.loading && !dashboardData.errors.bugs && (
              <div className="project-overview-list">
                {severityCounts.map(({ severity, count }) => (
                  <div className="project-overview-row" key={severity}>
                    <div className="project-overview-info"><strong>{severity} severity</strong></div>
                    <Badge tone={severity === 'Critical' ? 'red' : severity === 'High' ? 'amber' : severity === 'Low' ? 'slate' : 'blue'}>{count}</Badge>
                  </div>
                ))}
              </div>
            )}
            {dashboardData.loading ? <LoadingState label="Loading bug reports…" /> : dashboardData.errors.bugs ? (
              <ErrorState message={dashboardData.errors.bugs} />
            ) : unresolvedBugs.length === 0 ? (
              <EmptyState title="No unresolved bugs" description="There are no open or in-progress reports in this view." />
            ) : (
              <DataTable columns={['Report', 'Project', 'Severity', 'Status']} emptyMessage="No unresolved bug reports.">
                {unresolvedBugs.slice(0, 8).map((bug) => (
                  <tr key={getEntityId(bug)}>
                    <td><Link to={`/bugs/${getEntityId(bug)}`}><strong>{bug.title}</strong></Link></td>
                    <td>{bug.project?.name || 'Unavailable'}</td>
                    <td><Badge tone={bug.severity === 'Critical' ? 'red' : bug.severity === 'High' ? 'amber' : bug.severity === 'Low' ? 'slate' : 'blue'}>{bug.severity}</Badge></td>
                    <td><Badge>{bug.status}</Badge></td>
                  </tr>
                ))}
              </DataTable>
            )}
          </Panel>
        )}

        {role === 'Admin' ? (
          <Panel title="Workspace operations" subtitle="Active incidents and API monitor status" action={<Link className="panel-link" to="/monitoring">Monitoring <ArrowRight size={14} /></Link>}>
            {dashboardData.loading ? <LoadingState label="Loading workspace operations…" /> : (
              <>
                <div className="health-summary">
                  <div>
                    <strong>{dashboardData.errors.incidents ? '—' : activeIncidents.length}</strong>
                    <span> active incidents</span>
                  </div>
                  <Link className="panel-link" to="/incidents">View incidents <ArrowRight size={14} /></Link>
                </div>
                {dashboardData.errors.incidents ? (
                  <div className="health-load-error"><ErrorState message={dashboardData.errors.incidents} /></div>
                ) : activeIncidents.length === 0 ? (
                  <EmptyState title="No active incidents" description="No open or in-progress incidents were returned." />
                ) : (
                  <div className="endpoint-preview">
                    {activeIncidents.slice(0, 4).map((incident) => (
                      <Link className="endpoint-preview-row" to={`/incidents/${getEntityId(incident)}`} key={getEntityId(incident)}>
                        <span className="status-pulse pulse-warn" />
                        <span className="endpoint-preview-name">{incident.title}</span>
                        <Badge>{incident.status}</Badge>
                      </Link>
                    ))}
                  </div>
                )}
                <div className="panel-heading">
                  <div><h2>API monitors</h2><p>{dashboardData.errors.monitors ? dashboardData.errors.monitors : `${activeMonitors.length} active of ${roleMonitors.length}`}</p></div>
                  <Link className="panel-link" to="/monitoring">View all <ArrowRight size={14} /></Link>
                </div>
                {dashboardData.errors.monitors ? (
                  <div className="health-load-error"><ErrorState message={dashboardData.errors.monitors} /></div>
                ) : roleMonitors.length === 0 ? (
                  <EmptyState title="No monitored endpoints" description="No API endpoints were returned for this workspace." />
                ) : (
                  <div className="endpoint-preview">
                    {roleMonitors.slice(0, 4).map((endpoint) => (
                      <Link className="endpoint-preview-row" to={`/monitoring/${getEntityId(endpoint)}`} key={getEntityId(endpoint)}>
                        <span className={`status-pulse ${monitorPulse(endpoint)}`} />
                        <span className="endpoint-preview-name">{endpoint.name}</span>
                        <Badge>{monitorStatus(endpoint)}</Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </Panel>
        ) : role === 'Developer' ? (
          <Panel title="My task progress and monitoring" subtitle="Development status across your projects" action={<Link className="panel-link" to="/tasks">View tasks <ArrowRight size={14} /></Link>}>
            {dashboardData.loading ? <LoadingState label="Loading developer work…" /> : (
              <>
                <div className="health-summary">
                  <div>
                    <strong>{dashboardData.errors.tasks ? '—' : completedTasks.length}</strong>
                    <span> of {dashboardData.errors.tasks ? '—' : roleTasks.length} tasks completed</span>
                  </div>
                </div>
                {dashboardData.errors.tasks ? (
                  <div className="health-load-error"><ErrorState message={dashboardData.errors.tasks} /></div>
                ) : roleTasks.length === 0 ? (
                  <EmptyState title="No tasks yet" description="Tasks for your projects will appear here." />
                ) : (
                  <div className="project-overview-list">
                    {taskStatusCounts.map(({ status, count }) => (
                      <div className="project-overview-row" key={status}>
                        <div className="project-overview-info"><strong>{status}</strong></div>
                        <Badge>{count}</Badge>
                      </div>
                    ))}
                  </div>
                )}
                <div className="panel-heading">
                  <div><h2>API monitoring</h2><p>{dashboardData.errors.monitors ? dashboardData.errors.monitors : `${activeMonitors.length} active monitors on your projects`}</p></div>
                  <Link className="panel-link" to="/monitoring">View all <ArrowRight size={14} /></Link>
                </div>
                {dashboardData.errors.monitors ? (
                  <div className="health-load-error"><ErrorState message={dashboardData.errors.monitors} /></div>
                ) : roleMonitors.length === 0 ? (
                  <EmptyState title="No monitored endpoints" description="No API endpoints were returned for your projects." />
                ) : (
                  <div className="endpoint-preview">
                    {roleMonitors.slice(0, 5).map((endpoint) => (
                      <Link className="endpoint-preview-row" to={`/monitoring/${getEntityId(endpoint)}`} key={getEntityId(endpoint)}>
                        <span className={`status-pulse ${monitorPulse(endpoint)}`} />
                        <span className="endpoint-preview-name">{endpoint.name}</span>
                        <Badge>{monitorStatus(endpoint)}</Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </Panel>
        ) : (
          <Panel title="Testing shortcuts" subtitle="Useful actions for test coverage" action={<Link className="panel-link" to="/bugs">Bug reports <ArrowRight size={14} /></Link>}>
            <div className="project-overview-list">
              <Link className="project-overview-row" to="/bugs">
                <Bug size={18} />
                <div className="project-overview-info"><strong>Open bug reports</strong><span>Review and filter your test findings</span></div>
              </Link>
              <Link className="project-overview-row" to="/projects">
                <FolderKanban size={18} />
                <div className="project-overview-info"><strong>Accessible projects</strong><span>Browse projects available for testing</span></div>
              </Link>
            </div>
          </Panel>
        )}
      </div>
      {role === 'Admin' && (
        <div className="dashboard-grid">
          <Panel title="Workspace delivery" subtitle={dashboardData.errors.tasks ? dashboardData.errors.tasks : `${roleTasks.length} tasks across all projects`}>
            {dashboardData.loading ? <LoadingState label="Loading workspace tasks…" /> : dashboardData.errors.tasks ? (
              <ErrorState message={dashboardData.errors.tasks} />
            ) : roleTasks.length === 0 ? (
              <EmptyState title="No workspace tasks" description="Tasks will appear here when they are created." />
            ) : (
              <div className="project-overview-list">
                {taskStatusCounts.map(({ status, count }) => (
                  <div className="project-overview-row" key={status}>
                    <div className="project-overview-info"><strong>{status}</strong></div>
                    <Badge>{count}</Badge>
                  </div>
                ))}
              </div>
            )}
            <div className="empty-action"><Link className="button button-secondary" to="/tasks">View workspace tasks</Link></div>
          </Panel>
          <Panel title="Workspace people" subtitle={dashboardData.errors.users ? dashboardData.errors.users : `${workspaceUserCount} registered accounts`}>
            {dashboardData.loading ? <LoadingState label="Loading user roles…" /> : dashboardData.errors.users ? (
              <ErrorState message={dashboardData.errors.users} />
            ) : (
              <div className="project-overview-list">
                {['Admin', 'Developer', 'Tester'].map((userRole) => (
                  <div className="project-overview-row" key={userRole}>
                    <div className="project-overview-info"><strong>{userRole}</strong></div>
                    <Badge>{userRoleCounts[userRole] || 0}</Badge>
                  </div>
                ))}
              </div>
            )}
            <div className="empty-action"><Link className="button button-secondary" to="/users">Manage users</Link></div>
          </Panel>
        </div>
      )}
    </div>
  )
}

export function ProjectsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const canCreate = user?.role === 'Admin' || user?.role === 'Developer'
  const [formOpen, setFormOpen] = useState(() => canCreate && location.state?.openCreate === true)
  const [editingProject, setEditingProject] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [deletingId, setDeletingId] = useState('')

  useEffect(() => {
    if (location.state?.openCreate === true) {
      navigate(`${location.pathname}${location.search}${location.hash}`, {
        replace: true,
        state: null,
      })
    }
  }, [location.hash, location.pathname, location.search, location.state, navigate])

  async function loadProjects(page = pagination.page) {
    setLoading(true)
    setError('')
    try {
      const result = await listProjects(page, pagination.limit)
      setItems(result.projects)
      setPagination(result.pagination)
    } catch (requestError) {
      setError(projectErrorMessage(requestError, 'load'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    listProjects(1, 10)
      .then((result) => {
        if (!active) return
        setItems(result.projects)
        setPagination(result.pagination)
      })
      .catch((requestError) => {
        if (active) setError(projectErrorMessage(requestError, 'load'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function saveProject(payload) {
    setSaving(true)
    setFormError('')
    try {
      if (editingProject) {
        await updateProjectRequest(editingProject._id, payload)
        setNotice('Project updated.')
      } else {
        await createProjectRequest(payload)
        setNotice('Project created.')
        setPagination((current) => ({ ...current, page: 1 }))
        await loadProjects(1)
      }
      setFormOpen(false)
      setEditingProject(null)
      if (editingProject) await loadProjects()
    } catch (requestError) {
      setFormError(projectErrorMessage(requestError, editingProject ? 'update' : 'create'))
    } finally {
      setSaving(false)
    }
  }

  async function removeProject(project) {
    if (!window.confirm(`Delete "${project.name}"? This action cannot be undone.`)) return
    setDeletingId(project._id)
    setError('')
    try {
      await deleteProjectRequest(project._id)
      setNotice('Project deleted.')
      await loadProjects(items.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page)
    } catch (requestError) {
      setError(projectErrorMessage(requestError, 'delete'))
    } finally {
      setDeletingId('')
    }
  }

  function beginCreate() {
    setEditingProject(null)
    setFormError('')
    setFormOpen(true)
  }

  function beginEdit(project) {
    setEditingProject(project)
    setFormError('')
    setFormOpen(true)
  }

  return (
    <div className="page">
      <PageHeading eyebrow="DEV PULSE" title="Projects" description="Keep an eye on delivery, health, and momentum across your teams." action={canCreate && <ActionButton onClick={beginCreate}><Plus size={16} /> New project</ActionButton>} />
      {notice && <div className="project-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}
      {error && (
        <div className="health-load-error">
          <ErrorState message={error} />
          <button className="button button-secondary" type="button" onClick={() => loadProjects()}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}
      {formOpen && <ProjectForm project={editingProject} onCancel={() => { setFormOpen(false); setEditingProject(null); setFormError('') }} onSubmit={saveProject} submitting={saving} error={formError} />}
      {!loading && !error && items.length > 0 && <div className="toolbar"><span className="project-result-count">{pagination.total} {pagination.total === 1 ? 'project' : 'projects'}</span><button className="button button-secondary" type="button" onClick={() => loadProjects()}><RefreshCw size={14} /> Refresh</button></div>}
      {loading ? <LoadingState label="Loading your projects…" /> : !error && items.length === 0 ? (
        <Panel><EmptyState title="No projects yet" description={canCreate ? 'Create a project to start organizing your team’s work.' : user?.role === 'Tester' ? 'Projects assigned to your Tester account will appear here.' : 'Projects you own will appear here.'} />{canCreate && <div className="empty-action"><ActionButton onClick={beginCreate}><Plus size={15} /> Create your first project</ActionButton></div>}</Panel>
      ) : !error && (
        <>
          <div className="project-card-grid">
        {items.map((project) => (
          <article className="project-card" key={project._id}>
            <div className="project-card-top"><ProjectMark project={project} large /><Badge>{project.priority}</Badge></div>
            <Link to={`/projects/${project._id}`} className="project-card-title">{project.name}</Link>
            <p className="project-description">{project.description}</p>
            <div className="project-card-metrics"><span><FolderKanban size={14} /> Owner: {project.owner?.name || 'Unknown'}</span></div>
            <div className="project-card-metrics"><span>Start: {project.startDate ? new Date(project.startDate).toLocaleDateString() : 'Not set'}</span><span>Target: {project.targetDate ? new Date(project.targetDate).toLocaleDateString() : 'Not set'}</span></div>
            <div className="project-card-footer"><Badge>{project.status}</Badge>{canManageProject(user, project) && <div className="project-row-actions"><button className="icon-button" type="button" aria-label={`Edit ${project.name}`} onClick={() => beginEdit(project)}><Edit3 size={15} /></button><button className="icon-button danger-icon" type="button" aria-label={`Delete ${project.name}`} disabled={deletingId === project._id} onClick={() => removeProject(project)}><Trash2 size={15} /></button></div>}</div>
            {user?.role === 'Admin' && (
              <div className="project-access-action">
                <ActionButton
                  secondary
                  onClick={() => navigate(`/projects/${project._id}`)}
                >
                  <Users size={15} /> Manage project access
                </ActionButton>
              </div>
            )}
          </article>
        ))}
          </div>
          {pagination.pages > 1 && <div className="project-pagination"><button className="button button-secondary" type="button" disabled={pagination.page <= 1} onClick={() => loadProjects(pagination.page - 1)}>Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="button button-secondary" type="button" disabled={pagination.page >= pagination.pages} onClick={() => loadProjects(pagination.page + 1)}>Next</button></div>}
        </>
      )}
    </div>
  )
}

export function ProjectDetailPage() {
  const { projectId } = useParams()
  const { user } = useAuth()
  const [project, setProject] = useState(null)
  const [loadedProjectId, setLoadedProjectId] = useState('')
  const [errorState, setErrorState] = useState({ projectId: '', message: '' })
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [healthRequestVersion, setHealthRequestVersion] = useState(0)
  const [projectHealthState, setProjectHealthState] = useState({
    projectId: '',
    requestVersion: -1,
    health: null,
    loading: true,
    error: '',
  })
  const [testerAccounts, setTesterAccounts] = useState([])
  const [selectedTesterIds, setSelectedTesterIds] = useState([])
  const [testerReload, setTesterReload] = useState(0)
  const [testerLoadState, setTesterLoadState] = useState({ loading: false, error: '' })
  const [savingTesters, setSavingTesters] = useState(false)
  const [testerNotice, setTesterNotice] = useState('')
  const navigate = useNavigate()
  const canAssignTesters = user?.role === 'Admin'
  const error = errorState.projectId === projectId ? errorState.message : ''
  const currentProjectHealthState = projectHealthState.projectId === projectId
    && projectHealthState.requestVersion === healthRequestVersion
    ? projectHealthState
    : { health: null, loading: true, error: '' }

  useEffect(() => {
    let active = true

    getProjectRequest(projectId)
      .then((result) => {
        if (!active) return
        setProject(result)
        setLoadedProjectId(projectId)
      })
      .catch((requestError) => {
        if (!active) return
        setErrorState({
          projectId,
          message: projectErrorMessage(requestError, 'load'),
        })
        setLoadedProjectId(projectId)
      })

    return () => {
      active = false
    }
  }, [projectId])

  useEffect(() => {
    let active = true

    getProjectHealthRequest(projectId)
      .then((health) => {
        if (!active) return
        setProjectHealthState({
          projectId,
          requestVersion: healthRequestVersion,
          health,
          loading: false,
          error: '',
        })
      })
      .catch((requestError) => {
        if (!active) return
        setProjectHealthState({
          projectId,
          requestVersion: healthRequestVersion,
          health: null,
          loading: false,
          error: getProjectHealthErrorMessage(requestError),
        })
      })

    return () => {
      active = false
    }
  }, [projectId, healthRequestVersion])

  useEffect(() => {
    if (!canAssignTesters || !project || String(project._id) !== String(projectId)) {
      return undefined
    }

    let active = true
    async function loadTesterAccounts() {
      setTesterLoadState({ loading: true, error: '' })
      try {
        const firstPage = await listUsers({ page: 1, limit: 100, role: 'Tester' })
        const accounts = [...firstPage.users]
        for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
          const result = await listUsers({ page, limit: 100, role: 'Tester' })
          accounts.push(...result.users)
        }
        if (!active) return
        setTesterAccounts(accounts)
        setSelectedTesterIds((project.members || []).map((member) => String(getEntityId(member))))
        setTesterLoadState({ loading: false, error: '' })
      } catch (requestError) {
        if (active) {
          setTesterLoadState({
            loading: false,
            error: userErrorMessage(requestError, 'load'),
          })
        }
      }
    }

    loadTesterAccounts()
    return () => {
      active = false
    }
  }, [canAssignTesters, project?._id, project, projectId, testerReload])

  async function saveProject(payload) {
    setSaving(true)
    setFormError('')
    try {
      const updatedProject = await updateProjectRequest(projectId, payload)
      setProject(updatedProject)
      setLoadedProjectId(projectId)
      setNotice('Project updated.')
      setFormOpen(false)
    } catch (requestError) {
      setFormError(projectErrorMessage(requestError, 'update'))
    } finally {
      setSaving(false)
    }
  }

  async function saveProjectTesters() {
    setSavingTesters(true)
    setTesterNotice('')
    setTesterLoadState((current) => ({ ...current, error: '' }))
    try {
      const updatedProject = await updateProjectTestersRequest(projectId, selectedTesterIds)
      setProject(updatedProject)
      setSelectedTesterIds((updatedProject.members || []).map((member) => String(getEntityId(member))))
      setTesterNotice('Tester access updated.')
    } catch (requestError) {
      setTesterLoadState((current) => ({
        ...current,
        error: userErrorMessage(requestError, 'update'),
      }))
    } finally {
      setSavingTesters(false)
    }
  }

  async function removeProject() {
    if (!window.confirm(`Delete "${project.name}"? This action cannot be undone.`)) return
    try {
      await deleteProjectRequest(projectId)
      navigate('/projects', { replace: true })
    } catch (requestError) {
      setErrorState({
        projectId,
        message: projectErrorMessage(requestError, 'delete'),
      })
    }
  }

  if (loadedProjectId !== projectId && !error) {
    return <div className="page"><LoadingState label="Loading project…" /></div>
  }

  if (!project) {
    return <div className="page"><PageHeading title="Project unavailable" description="This project could not be found or you do not have access." /><ErrorState message={error || 'Project not found.'} /><Link className="button button-secondary inline-button" to="/projects">Back to projects</Link></div>
  }

  const mayManage = canManageProject(user, project)

  return (
    <div className="page">
      <div className="back-link-row"><Link to="/projects" className="back-link">← All projects</Link></div>
      {notice && <div className="project-notice" role="status">{notice}</div>}
      {error && <ErrorState message={error} />}
      <PageHeading title={project.name} description={project.description || 'No description provided.'} action={mayManage && <><ActionButton secondary onClick={() => { setFormError(''); setFormOpen((open) => !open) }}><Edit3 size={15} /> {formOpen ? 'Close editor' : 'Edit project'}</ActionButton><button className="button button-danger" type="button" onClick={removeProject}><Trash2 size={15} /> Delete</button></>} />
      {formOpen && <ProjectForm project={project} onCancel={() => setFormOpen(false)} onSubmit={saveProject} submitting={saving} error={formError} />}
      <div className="project-detail-banner"><ProjectMark project={{ ...project, initials: project.name.slice(0, 2).toUpperCase() }} large /><div><span className="eyebrow">PROJECT PRIORITY</span><div className="detail-score">{project.priority}</div></div><Badge>{project.status}</Badge><div className="detail-banner-spacer" /><div className="project-owner-label">Owned by <strong>{project.owner?.name || 'Unknown'}</strong></div></div>
      <Panel title="Project details" subtitle="Project information">
        <dl className="project-detail-list"><div><dt>Start date</dt><dd>{project.startDate ? new Date(project.startDate).toLocaleDateString() : 'Not set'}</dd></div><div><dt>Target date</dt><dd>{project.targetDate ? new Date(project.targetDate).toLocaleDateString() : 'Not set'}</dd></div><div><dt>Created</dt><dd>{new Date(project.createdAt).toLocaleDateString()}</dd></div><div><dt>Last updated</dt><dd>{new Date(project.updatedAt).toLocaleDateString()}</dd></div></dl>
      </Panel>
      {canAssignTesters && (
        <Panel title="Manage project access" subtitle="Only selected Tester accounts can view this project and submit bug reports.">
          {testerNotice && <div className="project-notice" role="status">{testerNotice}</div>}
          {testerLoadState.loading ? (
            <LoadingState label="Loading Tester accounts…" />
          ) : testerLoadState.error ? (
            <div className="health-load-error">
              <ErrorState message={testerLoadState.error} />
              <button className="button button-secondary" type="button" onClick={() => setTesterReload((version) => version + 1)}>Retry</button>
            </div>
          ) : testerAccounts.length === 0 ? (
            <div className="project-form">
              <EmptyState title="No Tester accounts" description="Provision a Tester account before assigning project access." />
              <div className="empty-action"><Link className="button button-secondary" to="/users">Manage users</Link></div>
            </div>
          ) : (
            <div className="project-form">
              <div className="project-member-list">
                {testerAccounts.map((tester) => (
                  <label className="project-member-option" key={tester._id}>
                    <input
                      type="checkbox"
                      checked={selectedTesterIds.includes(String(tester._id))}
                      onChange={(event) => {
                        setSelectedTesterIds((current) => event.target.checked
                          ? [...current, String(tester._id)]
                          : current.filter((id) => id !== String(tester._id)))
                      }}
                    />
                    <span><strong>{tester.name}</strong><small>{tester.email}</small></span>
                  </label>
                ))}
              </div>
              <div className="project-form-actions">
                <button className="button button-primary" type="button" onClick={saveProjectTesters} disabled={savingTesters || testerLoadState.loading}>
                  {savingTesters ? 'Saving…' : 'Save Tester access'}
                </button>
              </div>
            </div>
          )}
        </Panel>
      )}
      <Panel title="Project health" subtitle="Current Health v1 score and component details">
        {currentProjectHealthState.loading ? (
          <LoadingState label="Loading project health…" />
        ) : currentProjectHealthState.error ? (
          <div className="health-load-error">
            <ErrorState message={currentProjectHealthState.error} />
            <button className="button button-secondary" type="button" onClick={() => setHealthRequestVersion((version) => version + 1)}>Retry</button>
          </div>
        ) : currentProjectHealthState.health ? (
          <ProjectHealthCard
            item={{
              project: { _id: project._id, name: project.name },
              health: currentProjectHealthState.health,
            }}
            showProjectLink={false}
          />
        ) : (
          <ErrorState message="The project health response was empty." />
        )}
      </Panel>
    </div>
  )
}

const TASK_PAGE_SIZE = 10
const TASK_STATUSES = ['Open', 'In Progress', 'Review', 'Completed']

async function getAllTasks() {
  const limit = 100
  const firstPage = await listTasksRequest({ page: 1, limit })
  const allTasks = [...firstPage.tasks]

  for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
    const result = await listTasksRequest({ page, limit })
    allTasks.push(...result.tasks)
  }

  return allTasks
}

async function getAllAccessibleProjects() {
  const limit = 100
  const firstPage = await listProjects(1, limit)
  const allProjects = [...firstPage.projects]

  for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
    const result = await listProjects(page, limit)
    allProjects.push(...result.projects)
  }

  return allProjects
}

function taskStatusTone(status) {
  if (status === 'Completed') return 'green'
  if (status === 'In Progress') return 'blue'
  if (status === 'Review') return 'amber'
  return 'slate'
}

function taskPriorityTone(priority) {
  if (priority === 'Critical') return 'red'
  if (priority === 'High') return 'amber'
  if (priority === 'Medium') return 'blue'
  return 'slate'
}

function TaskTable({ rows, canManage, updatingTaskId, onStatusChange }) {
  return (
    <Panel className="table-panel">
      <DataTable columns={['Task', 'Project', 'Created by', 'Due date', 'Priority', 'Status']}>
        {rows.map((task) => (
          <tr key={task._id}>
            <td><span className="task-title-cell"><CircleDashed size={16} />{task.title}</span></td>
            <td>{task.project?.name || '—'}</td>
            <td>{task.createdBy?.name || '—'}</td>
            <td>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Not set'}</td>
            <td><Badge tone={taskPriorityTone(task.priority)}>{task.priority}</Badge></td>
            <td>
              {canManage ? (
                <select
                  className="task-status-select"
                  aria-label={`Update status for ${task.title}`}
                  value={task.status}
                  disabled={updatingTaskId === task._id}
                  onChange={(event) => onStatusChange(task, event.target.value)}
                >
                  {TASK_STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
              ) : (
                <Badge tone={taskStatusTone(task.status)}>{task.status}</Badge>
              )}
            </td>
          </tr>
        ))}
      </DataTable>
    </Panel>
  )
}

function TaskForm({
  projects,
  loadingProjects,
  projectError,
  onRetryProjects,
  onCancel,
  onSubmit,
  submitting,
  error,
}) {
  const [values, setValues] = useState({
    projectId: '',
    title: '',
    description: '',
    priority: 'Medium',
    dueDate: '',
  })

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({
      projectId: values.projectId,
      title: values.title.trim(),
      description: values.description.trim(),
      priority: values.priority,
      dueDate: values.dueDate || null,
    })
  }

  return (
    <Panel title="Create task" subtitle="Add a task to one of your accessible projects.">
      {projectError && (
        <div className="bug-form-message">
          <ErrorState message={projectError} />
          <button className="button button-secondary" type="button" onClick={onRetryProjects}>Retry loading projects</button>
        </div>
      )}
      <form className="project-form" onSubmit={handleSubmit}>
        <div className="project-form-grid">
          <label className="project-field project-field-wide">
            <span>Project</span>
            <select
              name="projectId"
              value={values.projectId}
              onChange={updateField}
              required
              disabled={loadingProjects || projects.length === 0}
            >
              <option value="">{loadingProjects ? 'Loading projects…' : 'Select a project'}</option>
              {projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}
            </select>
            {!loadingProjects && !projectError && projects.length === 0 && (
              <small>You need access to a project before creating a task.</small>
            )}
          </label>
          <label className="project-field project-field-wide">
            <span>Title</span>
            <input name="title" value={values.title} onChange={updateField} minLength={3} maxLength={160} required autoFocus />
          </label>
          <label className="project-field project-field-wide">
            <span>Description</span>
            <textarea name="description" value={values.description} onChange={updateField} maxLength={2000} rows={3} />
          </label>
          <label className="project-field">
            <span>Priority</span>
            <select name="priority" value={values.priority} onChange={updateField}>
              {['Low', 'Medium', 'High', 'Critical'].map((priority) => <option key={priority}>{priority}</option>)}
            </select>
          </label>
          <label className="project-field">
            <span>Due date</span>
            <input type="date" name="dueDate" value={values.dueDate} onChange={updateField} />
          </label>
        </div>
        {error && <ErrorState message={error} />}
        <div className="project-form-actions">
          <button type="button" className="button button-secondary" onClick={onCancel} disabled={submitting}>Cancel</button>
          <button
            type="submit"
            className="button button-primary"
            disabled={submitting || loadingProjects || Boolean(projectError) || projects.length === 0}
          >
            {submitting ? 'Creating…' : 'Create task'}
          </button>
        </div>
      </form>
    </Panel>
  )
}

export function TasksPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const canManageTasks = ['Admin', 'Developer'].includes(user?.role)
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: TASK_PAGE_SIZE, total: 0, pages: 0 })
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [taskListError, setTaskListError] = useState('')
  const [actionError, setActionError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [formOpen, setFormOpen] = useState(() => canManageTasks && location.state?.openCreate === true)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [updatingTaskId, setUpdatingTaskId] = useState('')
  const [projectsForForm, setProjectsForForm] = useState([])
  const [loadingProjects, setLoadingProjects] = useState(false)
  const [projectError, setProjectError] = useState('')
  const [projectRequestVersion, setProjectRequestVersion] = useState(0)

  useEffect(() => {
    if (location.state?.openCreate === true) {
      navigate(`${location.pathname}${location.search}${location.hash}`, {
        replace: true,
        state: null,
      })
    }
  }, [location.hash, location.pathname, location.search, location.state, navigate])

  useEffect(() => {
    let active = true

    async function loadTasks() {
      try {
        if (filter === 'createdByMe') {
          const allTasks = await getAllTasks()
          const userId = String(user?._id || user?.id || '')
          const ownTasks = allTasks.filter((task) => {
            const creatorId = task.createdBy?._id || task.createdBy?.id || task.createdBy
            return String(creatorId || '') === userId
          })
          const pages = Math.ceil(ownTasks.length / TASK_PAGE_SIZE)

          if (active) {
            setItems(ownTasks.slice((page - 1) * TASK_PAGE_SIZE, page * TASK_PAGE_SIZE))
            setPagination({ page, limit: TASK_PAGE_SIZE, total: ownTasks.length, pages })
          }
        } else {
          const result = await listTasksRequest({
            page,
            limit: TASK_PAGE_SIZE,
            ...(filter === 'completed' ? { status: 'Completed' } : {}),
          })

          if (active) {
            setItems(result.tasks)
            setPagination(result.pagination)
          }
        }

        if (active) setTaskListError('')
      } catch (requestError) {
        if (active) setTaskListError(taskErrorMessage(requestError, 'load'))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadTasks()
    return () => {
      active = false
    }
  }, [filter, page, refreshKey, user])

  useEffect(() => {
    if (!formOpen || !canManageTasks) return undefined

    let active = true
    getAllAccessibleProjects()
      .then((result) => {
        if (active) setProjectsForForm(result)
      })
      .catch((requestError) => {
        if (active) setProjectError(projectErrorMessage(requestError, 'load'))
      })
      .finally(() => {
        if (active) setLoadingProjects(false)
      })

    return () => {
      active = false
    }
  }, [formOpen, canManageTasks, projectRequestVersion])

  function beginCreate() {
    setFormError('')
    setProjectError('')
    setLoadingProjects(true)
    setFormOpen(true)
  }

  function retryProjects() {
    setProjectError('')
    setLoadingProjects(true)
    setProjectRequestVersion((version) => version + 1)
  }

  function refreshTasks() {
    setLoading(true)
    setTaskListError('')
    setActionError('')
    setItems([])
    setRefreshKey((version) => version + 1)
  }

  function selectFilter(nextFilter) {
    if (filter === nextFilter && page === 1) {
      refreshTasks()
      return
    }

    setFilter(nextFilter)
    setPage(1)
    setLoading(true)
    setTaskListError('')
    setActionError('')
    setNotice('')
    setItems([])
  }

  function changePage(nextPage) {
    setPage(nextPage)
    setLoading(true)
    setTaskListError('')
    setItems([])
  }

  async function submitTask(payload) {
    setSaving(true)
    setFormError('')
    try {
      await createTaskRequest(payload)
      setNotice('Task created successfully.')
      setFormOpen(false)
      setFilter('all')
      setPage(1)
      setLoading(true)
      setItems([])
      setRefreshKey((version) => version + 1)
    } catch (requestError) {
      setFormError(taskErrorMessage(requestError, 'create'))
    } finally {
      setSaving(false)
    }
  }

  async function updateTaskStatus(task, status) {
    setUpdatingTaskId(task._id)
    setActionError('')
    try {
      await updateTaskStatusRequest(task._id, status)
      setNotice('Task status updated successfully.')
      setPage(1)
      setLoading(true)
      setItems([])
      setRefreshKey((version) => version + 1)
    } catch (requestError) {
      setActionError(taskErrorMessage(requestError, 'update'))
    } finally {
      setUpdatingTaskId('')
    }
  }

  const emptyDescription = filter === 'completed'
    ? 'Completed tasks will appear here.'
    : filter === 'createdByMe'
      ? 'No tasks created by your account were found.'
      : canManageTasks
        ? 'Create a task to start tracking work in an accessible project.'
        : 'Tasks in your accessible projects will appear here.'

  return (
    <div className="page">
      <PageHeading
        eyebrow="DEVPULSE"
        title="Tasks"
        description="Plan the work, keep momentum, and see what’s next."
        action={canManageTasks && (
          <ActionButton onClick={() => {
            if (formOpen) setFormOpen(false)
            else beginCreate()
          }}>
            {formOpen ? <X size={16} /> : <Plus size={16} />}
            {formOpen ? 'Close form' : 'New task'}
          </ActionButton>
        )}
      />
      {notice && <div className="project-notice" role="status">{notice}</div>}
      {actionError && <ErrorState message={actionError} />}
      {formOpen && canManageTasks && (
        <TaskForm
          projects={projectsForForm}
          loadingProjects={loadingProjects}
          projectError={projectError}
          onRetryProjects={retryProjects}
          onCancel={() => { setFormOpen(false); setFormError('') }}
          onSubmit={submitTask}
          submitting={saving}
          error={formError}
        />
      )}
      <div className="toolbar">
        <div className="filter-tabs" aria-label="Task filters">
          <button className={`filter-tab ${filter === 'all' ? 'active' : ''}`} type="button" aria-pressed={filter === 'all'} onClick={() => selectFilter('all')}>All tasks</button>
          <button className={`filter-tab ${filter === 'createdByMe' ? 'active' : ''}`} type="button" aria-pressed={filter === 'createdByMe'} onClick={() => selectFilter('createdByMe')}>Created by me</button>
          <button className={`filter-tab ${filter === 'completed' ? 'active' : ''}`} type="button" aria-pressed={filter === 'completed'} onClick={() => selectFilter('completed')}>Completed</button>
        </div>
      </div>
      {loading ? (
        <LoadingState label="Loading tasks…" />
      ) : taskListError ? (
        <Panel>
          <ErrorState message={taskListError} />
          <div className="empty-action">
            <button className="button button-secondary" type="button" onClick={refreshTasks}>Retry</button>
          </div>
        </Panel>
      ) : items.length === 0 ? (
        <Panel><EmptyState title="No tasks found" description={emptyDescription} /></Panel>
      ) : (
        <>
          <TaskTable
            rows={items}
            canManage={canManageTasks}
            updatingTaskId={updatingTaskId}
            onStatusChange={updateTaskStatus}
          />
          {pagination.pages > 1 && (
            <div className="project-pagination">
              <button className="button button-secondary" type="button" disabled={page <= 1 || loading} onClick={() => changePage(page - 1)}>Previous</button>
              <span>Page {page} of {pagination.pages} · {pagination.total} tasks</span>
              <button className="button button-secondary" type="button" disabled={page >= pagination.pages || loading} onClick={() => changePage(page + 1)}>Next</button>
            </div>
          )}
          <div className="table-footnote">
            <span><CircleDashed size={14} /> Showing {items.length} of {pagination.total} tasks</span>
            <span>{filter === 'createdByMe' ? 'Filtered by task creator' : 'Live task data'}</span>
          </div>
        </>
      )}
    </div>
  )
}

function BugReportForm({ bug, onCancel, onSubmit, submitting, error }) {
  const [values, setValues] = useState(() => ({
    projectId: bug?.project?._id || bug?.project || '',
    title: bug?.title || '',
    description: bug?.description || '',
    severity: bug?.severity || 'Medium',
    stepsToReproduce: bug?.stepsToReproduce || '',
    expectedResult: bug?.expectedResult || '',
    actualResult: bug?.actualResult || '',
    environment: bug?.environment || '',
  }))
  const [projectsForForm, setProjectsForForm] = useState([])
  const [loadingProjects, setLoadingProjects] = useState(!bug)
  const [projectError, setProjectError] = useState('')

  useEffect(() => {
    if (bug) return undefined

    let active = true
    listProjects(1, 100)
      .then((result) => {
        if (active) setProjectsForForm(result.projects)
      })
      .catch((requestError) => {
        if (active) setProjectError(getBugErrorMessage(requestError, 'load projects for'))
      })
      .finally(() => {
        if (active) setLoadingProjects(false)
      })

    return () => {
      active = false
    }
  }, [bug])

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({
      ...(bug ? {} : { projectId: values.projectId }),
      title: values.title.trim(),
      description: values.description.trim(),
      severity: values.severity,
      stepsToReproduce: values.stepsToReproduce.trim(),
      expectedResult: values.expectedResult.trim(),
      actualResult: values.actualResult.trim(),
      environment: values.environment.trim(),
    })
  }

  return (
    <Panel
      title={bug ? 'Edit bug report' : 'Report a bug'}
      subtitle={bug ? 'Project and reporter cannot be changed.' : 'Include enough context to help your team reproduce the issue.'}
    >
      {projectError && <div className="bug-form-message"><ErrorState message={projectError} /></div>}
      <form className="bug-form" onSubmit={handleSubmit}>
        <div className="bug-form-grid">
          {!bug && (
            <label className="bug-field bug-field-wide">
              <span>Project</span>
              <select name="projectId" value={values.projectId} onChange={updateField} required disabled={loadingProjects || projectsForForm.length === 0}>
                <option value="">{loadingProjects ? 'Loading projects…' : 'Select a project'}</option>
                {projectsForForm.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}
              </select>
              {!loadingProjects && !projectError && projectsForForm.length === 0 && <small>You need access to a project before filing a report.</small>}
            </label>
          )}
          <label className="bug-field bug-field-wide">
            <span>Title</span>
            <input name="title" value={values.title} onChange={updateField} minLength={3} maxLength={160} required autoFocus />
          </label>
          <label className="bug-field bug-field-wide">
            <span>Detailed description</span>
            <textarea name="description" value={values.description} onChange={updateField} maxLength={5000} rows={4} required />
            <small>A specific description earns ReproScore completeness points.</small>
          </label>
          <label className="bug-field">
            <span>Severity</span>
            <select name="severity" value={values.severity} onChange={updateField}>
              {bugSeverities.map((severity) => <option key={severity}>{severity}</option>)}
            </select>
          </label>
          <label className="bug-field bug-field-wide">
            <span>Steps to reproduce</span>
            <textarea name="stepsToReproduce" value={values.stepsToReproduce} onChange={updateField} maxLength={5000} rows={4} />
          </label>
          <label className="bug-field">
            <span>Expected result</span>
            <textarea name="expectedResult" value={values.expectedResult} onChange={updateField} maxLength={2000} rows={3} />
          </label>
          <label className="bug-field">
            <span>Actual result</span>
            <textarea name="actualResult" value={values.actualResult} onChange={updateField} maxLength={2000} rows={3} />
          </label>
          <label className="bug-field bug-field-wide">
            <span>Environment / browser information</span>
            <textarea name="environment" value={values.environment} onChange={updateField} maxLength={1000} rows={2} placeholder="For example: Firefox 132 on Windows 11" />
          </label>
        </div>
        {error && <div className="bug-form-message"><ErrorState message={error} /></div>}
        <div className="bug-form-actions">
          <button type="button" className="button button-secondary" onClick={onCancel} disabled={submitting}>Cancel</button>
          <button type="submit" className="button button-primary" disabled={submitting || loadingProjects || Boolean(projectError) || (!bug && projectsForForm.length === 0)}>
            {submitting ? 'Saving…' : bug ? 'Save changes' : 'Submit report'}
          </button>
        </div>
      </form>
    </Panel>
  )
}

export function BugReportsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [filters, setFilters] = useState({ status: '', severity: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(() => location.state?.openCreate === true)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (location.state?.openCreate === true) {
      navigate(`${location.pathname}${location.search}${location.hash}`, {
        replace: true,
        state: null,
      })
    }
  }, [location.hash, location.pathname, location.search, location.state, navigate])

  useEffect(() => {
    let active = true
    listBugs({
      page: pagination.page,
      limit: pagination.limit,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.severity ? { severity: filters.severity } : {}),
    })
      .then((result) => {
        if (!active) return
        setItems(result.bugs)
        setPagination(result.pagination)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getBugErrorMessage(requestError, 'load'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [filters, pagination.page, pagination.limit, refreshKey])

  function changeFilter(event) {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
    setPagination((current) => ({ ...current, page: 1 }))
    setLoading(true)
    setError('')
  }

  async function submitBug(payload) {
    setSaving(true)
    setFormError('')
    try {
      await createBugRequest(payload)
      setNotice('Bug report submitted.')
      setFormOpen(false)
      setPagination((current) => ({ ...current, page: 1 }))
      setLoading(true)
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setFormError(getBugErrorMessage(requestError, 'create'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page">
      <PageHeading
        eyebrow="REPROFLOW"
        title="Bug reports"
        description="Triage reports and give your team the context to fix issues faster."
        action={<ActionButton onClick={() => { setFormError(''); setFormOpen((open) => !open) }}><Plus size={16} /> {formOpen ? 'Close form' : 'Report a bug'}</ActionButton>}
      />
      {notice && <div className="project-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}
      {formOpen && <BugReportForm onCancel={() => { setFormOpen(false); setFormError('') }} onSubmit={submitBug} submitting={saving} error={formError} />}
      <div className="bug-toolbar">
        <div className="bug-filters">
          <label><span>Status</span><select name="status" value={filters.status} onChange={changeFilter}><option value="">All statuses</option>{bugStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          <label><span>Severity</span><select name="severity" value={filters.severity} onChange={changeFilter}><option value="">All severities</option>{bugSeverities.map((severity) => <option key={severity}>{severity}</option>)}</select></label>
        </div>
        <div className="bug-list-meta">
          <span>{pagination.total} {pagination.total === 1 ? 'report' : 'reports'}</span>
          <button className="button button-secondary" type="button" onClick={() => { setLoading(true); setError(''); setRefreshKey((current) => current + 1) }} disabled={loading}><RefreshCw size={14} /> Refresh</button>
        </div>
      </div>
      {error && <ErrorState message={error} />}
      {loading ? <LoadingState label="Loading bug reports…" /> : !error && items.length === 0 ? (
        <Panel><EmptyState title="No bug reports found" description="Try changing the filters or submit a report to help your team investigate an issue." /></Panel>
      ) : !error && (
        <>
          <Panel className="table-panel">
            <DataTable columns={['Report', 'Project', 'Severity', 'ReproScore', 'Reporter', 'Status', 'Reported']}>
              {items.map((bug) => {
                const score = bug.reproScore?.score ?? 0
                const missing = bug.reproScore?.missingFields || []
                return (
                  <tr key={bug._id}>
                    <td><div className="bug-name"><Link to={`/bugs/${bug._id}`}><strong>{bug.title}</strong></Link><span>Reported {new Date(bug.createdAt).toLocaleDateString()}</span></div></td>
                    <td>{bug.project?.name || 'Unknown project'}</td>
                    <td><Badge tone={severityTone(bug.severity)}>{bug.severity}</Badge></td>
                    <td><span className="repro-score" title={missing.length ? `Missing: ${missing.map((field) => reproFieldLabels[field] || field).join(', ')}` : 'All report completeness factors are present.'}><span>{score}%</span><i><b style={{ width: `${score}%` }} /></i></span></td>
                    <td>{bug.reporter?.name || 'Unknown'}</td>
                    <td><Badge>{bug.status}</Badge></td>
                    <td>{new Date(bug.createdAt).toLocaleDateString()}</td>
                  </tr>
                )
              })}
            </DataTable>
          </Panel>
          {pagination.pages > 1 && <div className="project-pagination"><button className="button button-secondary" type="button" disabled={pagination.page <= 1 || loading} onClick={() => { setLoading(true); setPagination((current) => ({ ...current, page: current.page - 1 })) }}>Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="button button-secondary" type="button" disabled={pagination.page >= pagination.pages || loading} onClick={() => { setLoading(true); setPagination((current) => ({ ...current, page: current.page + 1 })) }}>Next</button></div>}
        </>
      )}
      <div className="table-footnote"><span><Bug size={14} /> ReproScore measures report completeness, not confirmed reproducibility.</span><span>Calculated by the server</span></div>
      {!user && <ErrorState message="Sign in to access bug reports." />}
    </div>
  )
}

export function BugDetailPage() {
  const { bugId } = useParams()
  const { user } = useAuth()
  const [bug, setBug] = useState(null)
  const [loadedBugId, setLoadedBugId] = useState('')
  const [errorState, setErrorState] = useState({ bugId: '', message: '' })
  const [formOpen, setFormOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(false)
  const [notice, setNotice] = useState('')
  const error = errorState.bugId === bugId ? errorState.message : ''

  useEffect(() => {
    let active = true
    getBugRequest(bugId)
      .then((result) => {
        if (!active) return
        setBug(result)
        setLoadedBugId(bugId)
      })
      .catch((requestError) => {
        if (!active) return
        setErrorState({ bugId, message: getBugErrorMessage(requestError, 'load') })
        setLoadedBugId(bugId)
      })

    return () => {
      active = false
    }
  }, [bugId])

  async function saveBug(payload) {
    setSaving(true)
    setFormError('')
    try {
      const updated = await updateBugRequest(bugId, payload)
      setBug(updated)
      setFormOpen(false)
      setNotice('Bug report updated.')
    } catch (requestError) {
      setFormError(getBugErrorMessage(requestError, 'update'))
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(event) {
    const status = event.target.value
    setStatusUpdating(true)
    setErrorState({ bugId: '', message: '' })
    try {
      const updated = await updateBugRequest(bugId, { status })
      setBug(updated)
      setNotice(`Status changed to ${status}.`)
    } catch (requestError) {
      setErrorState({ bugId, message: getBugErrorMessage(requestError, 'update') })
    } finally {
      setStatusUpdating(false)
    }
  }

  if (loadedBugId !== bugId && !error) {
    return <div className="page"><LoadingState label="Loading bug report…" /></div>
  }

  if (!bug || loadedBugId !== bugId) {
    return <div className="page"><PageHeading eyebrow="REPROFLOW" title="Report unavailable" description="This report could not be found or you do not have access." /><ErrorState message={error || 'Bug report not found.'} /><Link className="button button-secondary inline-button" to="/bugs">Back to bug reports</Link></div>
  }

  const mayManage = canManageBug(user, bug)
  const score = bug.reproScore?.score ?? 0
  const missingFields = bug.reproScore?.missingFields || []

  return (
    <div className="page">
      <div className="back-link-row"><Link to="/bugs" className="back-link">← All bug reports</Link></div>
      {notice && <div className="project-notice" role="status">{notice}</div>}
      {error && <ErrorState message={error} />}
      <PageHeading
        eyebrow="REPROFLOW"
        title={bug.title}
        description={`${bug.project?.name || 'Unknown project'} · Reported by ${bug.reporter?.name || 'Unknown'}`}
        action={mayManage && <ActionButton secondary onClick={() => { setFormError(''); setFormOpen((open) => !open) }}><Edit3 size={15} /> {formOpen ? 'Close editor' : 'Edit report'}</ActionButton>}
      />
      <div className="bug-detail-summary">
        <Badge tone={severityTone(bug.severity)}>{bug.severity}</Badge>
        {mayManage ? (
          <label className="bug-status-control"><span>Status</span><select value={bug.status} onChange={changeStatus} disabled={statusUpdating}>{bugStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
        ) : <Badge>{bug.status}</Badge>}
        <div className="bug-score-detail"><strong>{score}%</strong><span>ReproScore</span><i><b style={{ width: `${score}%` }} /></i></div>
      </div>
      {formOpen && <BugReportForm key={bug._id} bug={bug} onCancel={() => setFormOpen(false)} onSubmit={saveBug} submitting={saving} error={formError} />}
      <Panel title="Report details" subtitle="Description and reproduction context">
        <div className="bug-detail-content">
          <section><h3>Detailed description</h3><p>{bug.description}</p></section>
          <section><h3>Steps to reproduce</h3><p className="bug-pre-wrap">{bug.stepsToReproduce || 'Not provided.'}</p></section>
          <div className="bug-detail-grid">
            <section><h3>Expected result</h3><p>{bug.expectedResult || 'Not provided.'}</p></section>
            <section><h3>Actual result</h3><p>{bug.actualResult || 'Not provided.'}</p></section>
          </div>
          <section><h3>Environment / browser</h3><p>{bug.environment || 'Not provided.'}</p></section>
        </div>
      </Panel>
      <Panel title={`ReproScore completeness: ${score}%`} subtitle="A transparent measure of how much diagnostic context is included; it does not confirm the bug is reproducible.">
        {missingFields.length > 0 ? <div className="bug-missing-fields"><strong>Details that could improve the score</strong><ul>{missingFields.map((field) => <li key={field}>{reproFieldLabels[field] || field}</li>)}</ul></div> : <div className="bug-score-complete" role="status">All report completeness details are present.</div>}
      </Panel>
      <div className="bug-detail-footer">Created {new Date(bug.createdAt).toLocaleString()} · Last updated {new Date(bug.updatedAt).toLocaleString()}</div>
    </div>
  )
}

function monitoringErrorMessage(error, action) {
  const status = error.response?.status
  if (status === 401) return 'Your session has expired. Sign in again to continue.'
  if (status === 403) return 'You do not have permission to perform this action.'
  if (status === 404) return 'This monitoring record could not be found.'
  if (status === 400) return 'Check the endpoint or incident details and try again.'
  if (status === 429) return 'This action is temporarily rate limited. Please wait and try again.'
  if (!error.response) return 'Unable to reach the monitoring service. Check your connection.'
  return `Unable to ${action} right now. Please try again later.`
}

function monitorStatus(check, isActive = true) {
  if (!isActive) return 'Paused'
  if (!check) return 'Pending'
  return check.success ? 'Operational' : 'Failing'
}

function MonitorForm({ endpoint, onCancel, onSubmit, submitting, error }) {
  const [values, setValues] = useState(() => ({
    projectId: endpoint?.project?._id || endpoint?.project || '',
    name: endpoint?.name || '',
    url: endpoint?.url || '',
    method: endpoint?.method || 'GET',
    expectedStatus: String(endpoint?.expectedStatus || 200),
    timeout: String(endpoint?.timeout || 5000),
    isActive: endpoint?.isActive !== false,
  }))
  const [projects, setProjects] = useState([])
  const [loadingProjects, setLoadingProjects] = useState(!endpoint)
  const [projectError, setProjectError] = useState('')
  const [projectLoadAttempt, setProjectLoadAttempt] = useState(0)

  useEffect(() => {
    if (endpoint) return undefined

    let active = true
    getAllAccessibleProjects()
      .then((result) => {
        if (active) setProjects(result)
      })
      .catch((requestError) => {
        if (active) setProjectError(monitoringErrorMessage(requestError, 'load accessible projects'))
      })
      .finally(() => {
        if (active) setLoadingProjects(false)
      })

    return () => {
      active = false
    }
  }, [endpoint, projectLoadAttempt])

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({
      ...(!endpoint ? { projectId: values.projectId } : {}),
      name: values.name.trim(),
      url: values.url.trim(),
      method: values.method,
      expectedStatus: Number(values.expectedStatus),
      timeout: Number(values.timeout),
      ...(endpoint ? { isActive: values.isActive } : {}),
    })
  }

  return (
    <Panel title={endpoint ? 'Edit endpoint' : 'Register an endpoint'} subtitle="Only monitor URLs you are authorized to check.">
      <form className="monitor-form" onSubmit={handleSubmit}>
        <div className="monitor-form-grid">
          {!endpoint && (
            <label className="monitor-field monitor-field-wide">
              <span>Project</span>
              <select name="projectId" value={values.projectId} onChange={updateField} required disabled={loadingProjects || Boolean(projectError) || projects.length === 0}>
                <option value="">{loadingProjects ? 'Loading projects…' : projects.length === 0 ? 'No accessible projects' : 'Select a project'}</option>
                {projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}
              </select>
            </label>
          )}
          <label className="monitor-field monitor-field-wide"><span>Endpoint name</span><input name="name" value={values.name} onChange={updateField} maxLength={120} required /></label>
          <label className="monitor-field monitor-field-wide"><span>URL</span><input name="url" type="url" value={values.url} onChange={updateField} placeholder="https://api.example.com/health" required /></label>
          <label className="monitor-field"><span>Method</span><select name="method" value={values.method} onChange={updateField}>{['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => <option key={method}>{method}</option>)}</select></label>
          <label className="monitor-field"><span>Expected HTTP status</span><input name="expectedStatus" type="number" min="100" max="599" value={values.expectedStatus} onChange={updateField} required /></label>
          <label className="monitor-field"><span>Timeout (ms)</span><input name="timeout" type="number" min="1000" max="10000" value={values.timeout} onChange={updateField} required /></label>
          {endpoint && <label className="monitor-field"><span>Monitoring state</span><select name="isActive" value={String(values.isActive)} onChange={(event) => setValues((current) => ({ ...current, isActive: event.target.value === 'true' }))}><option value="true">Active</option><option value="false">Paused</option></select></label>}
        </div>
        {!endpoint && loadingProjects && <LoadingState label="Loading accessible projects…" />}
        {!endpoint && projectError && <><ErrorState message={projectError} /><button type="button" className="button button-secondary" onClick={() => { setProjectError(''); setLoadingProjects(true); setProjectLoadAttempt((attempt) => attempt + 1) }}>Retry loading projects</button></>}
        {!endpoint && !loadingProjects && !projectError && projects.length === 0 && <EmptyState title="No accessible projects" description="A project is required to register an endpoint. Create a project or ask an administrator for access." />}
        <p className="monitor-form-hint">Monitoring is limited by server-side URL and network safety checks. Authentication headers and response bodies are not entered here.</p>
        {error && <ErrorState message={error} />}
        <div className="project-form-actions"><button type="button" className="button button-secondary" onClick={onCancel} disabled={submitting}>Cancel</button><button type="submit" className="button button-primary" disabled={submitting || (!endpoint && (loadingProjects || Boolean(projectError) || projects.length === 0 || !values.projectId))}>{submitting ? 'Saving…' : endpoint ? 'Save changes' : 'Add endpoint'}</button></div>
      </form>
    </Panel>
  )
}

export function ApiMonitoringPage() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [checks, setChecks] = useState({})
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingEndpoint, setEditingEndpoint] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [checkingId, setCheckingId] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const canManage = ['Admin', 'Developer'].includes(user?.role)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const result = await listMonitors({ page: pagination.page, limit: pagination.limit })
        const latestPairs = await Promise.all(
          result.endpoints.map(async (endpoint) => [
            endpoint._id,
            await getLatestMonitorCheck(endpoint._id),
          ])
        )
        if (!active) return
        setItems(result.endpoints)
        setPagination(result.pagination)
        setChecks(Object.fromEntries(latestPairs))
        setError('')
      } catch (requestError) {
        if (active) setError(monitoringErrorMessage(requestError, 'load monitored endpoints'))
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => { active = false }
  }, [pagination.page, pagination.limit, refreshKey])

  async function submitEndpoint(payload) {
    setSaving(true)
    setFormError('')
    try {
      if (editingEndpoint) {
        await updateMonitorRequest(editingEndpoint._id, payload)
        setNotice('Endpoint configuration updated.')
      } else {
        await createMonitorRequest(payload)
        setNotice('Endpoint registered for monitoring.')
      }
      setFormOpen(false)
      setEditingEndpoint(null)
      setPagination((current) => ({ ...current, page: 1 }))
      setLoading(true)
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setFormError(monitoringErrorMessage(requestError, editingEndpoint ? 'update endpoint' : 'register endpoint'))
    } finally {
      setSaving(false)
    }
  }

  async function checkEndpoint(endpoint) {
    setCheckingId(endpoint._id)
    setError('')
    try {
      const check = await runMonitorCheck(endpoint._id)
      setChecks((current) => ({ ...current, [endpoint._id]: check }))
      setNotice(`Manual check completed for ${endpoint.name}.`)
    } catch (requestError) {
      setError(monitoringErrorMessage(requestError, 'run check'))
    } finally {
      setCheckingId('')
    }
  }

  async function removeEndpoint(endpoint) {
    if (!window.confirm(`Remove monitoring for "${endpoint.name}"?`)) return
    setDeletingId(endpoint._id)
    setError('')
    try {
      await deleteMonitorRequest(endpoint._id)
      setNotice('Monitoring endpoint removed.')
      setLoading(true)
      if (items.length === 1 && pagination.page > 1) {
        setPagination((current) => ({ ...current, page: current.page - 1 }))
      } else {
        setRefreshKey((current) => current + 1)
      }
    } catch (requestError) {
      setError(monitoringErrorMessage(requestError, 'remove endpoint'))
    } finally {
      setDeletingId('')
    }
  }

  const activeCount = items.filter((endpoint) => endpoint.isActive).length
  const healthyCount = items.filter((endpoint) => endpoint.isActive && checks[endpoint._id]?.success).length

  return (
    <div className="page">
      <PageHeading eyebrow="APIWATCH" title="API monitoring" description="Track availability and response times for your monitored endpoints." action={canManage && <ActionButton onClick={() => { setEditingEndpoint(null); setFormError(''); setFormOpen((open) => !open) }}><Plus size={16} /> {formOpen ? 'Close form' : 'Add endpoint'}</ActionButton>} />
      {notice && <div className="project-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}
      {formOpen && <MonitorForm key={editingEndpoint?._id || 'new-monitor'} endpoint={editingEndpoint} onCancel={() => { setFormOpen(false); setEditingEndpoint(null); setFormError('') }} onSubmit={submitEndpoint} submitting={saving} error={formError} />}
      <div className="monitor-summary"><div className="monitor-summary-icon"><Activity size={20} /></div><div><strong>{loading ? 'Checking endpoint status…' : error ? 'Monitoring data unavailable' : activeCount === 0 ? 'No active endpoints' : `${healthyCount} of ${activeCount} active endpoints responding`}</strong><span>Availability shown from the latest recorded checks</span></div><div className="monitor-summary-right"><span>Active endpoints</span><strong>{pagination.total}</strong></div></div>
      <div className="stats-grid compact-stats"><StatCard label="Monitored endpoints" value={pagination.total} note="Visible to your account" icon={Signal} tone="blue" /><StatCard label="Active endpoints" value={activeCount} note="Current page" icon={Activity} tone="violet" /><StatCard label="Responding normally" value={healthyCount} note="Based on latest checks" icon={CheckCircle2} tone="green" /><StatCard label="Recent checks" value={Object.values(checks).filter(Boolean).length} note="Loaded for this page" icon={Clock3} tone="orange" /></div>
      {error && <ErrorState message={error} />}
      {loading ? <LoadingState label="Loading monitored endpoints…" /> : !error && items.length === 0 ? <Panel><EmptyState title="No endpoints yet" description={canManage ? 'Register an endpoint to begin monitoring its availability.' : 'Monitored endpoints will appear here when available.'} />{canManage && <div className="empty-action"><ActionButton onClick={() => setFormOpen(true)}><Plus size={15} /> Register endpoint</ActionButton></div>}</Panel> : !error && (
        <>
          <Panel className="table-panel" title="Monitored endpoints" subtitle="Check results and history are available for each endpoint.">
            <DataTable columns={['Endpoint', 'Method', 'Status', 'Response time', 'Last checked', 'Actions']}>
              {items.map((endpoint) => {
                const check = checks[endpoint._id]
                const status = monitorStatus(check, endpoint.isActive)
                return (
                  <tr key={endpoint._id}>
                    <td><div className="endpoint-cell"><span className={`status-pulse ${status === 'Failing' ? 'pulse-warn' : status !== 'Operational' ? 'pulse-muted' : ''}`} /><div><Link to={`/monitoring/${endpoint._id}`}><strong>{endpoint.name}</strong></Link><span>{endpoint.url}</span></div></div></td>
                    <td><Badge>{endpoint.method || 'GET'}</Badge></td>
                    <td><Badge tone={status === 'Operational' ? 'green' : status === 'Failing' ? 'red' : 'slate'}>{status}</Badge></td>
                    <td>{check?.responseTime == null ? '—' : `${check.responseTime} ms`}</td>
                    <td>{check?.checkedAt ? new Date(check.checkedAt).toLocaleString() : 'No checks yet'}</td>
                    <td><div className="monitor-row-actions"><button className="button button-secondary" type="button" disabled={!canManage || checkingId === endpoint._id || !endpoint.isActive} onClick={() => checkEndpoint(endpoint)}>{checkingId === endpoint._id ? 'Checking…' : 'Check now'}</button>{canManage && <><button className="icon-button" type="button" aria-label={`Edit ${endpoint.name}`} onClick={() => { setEditingEndpoint(endpoint); setFormError(''); setFormOpen(true) }}><Edit3 size={15} /></button><button className="icon-button danger-icon" type="button" aria-label={`Remove ${endpoint.name}`} disabled={deletingId === endpoint._id} onClick={() => removeEndpoint(endpoint)}><Trash2 size={15} /></button></>}</div></td>
                  </tr>
                )
              })}
            </DataTable>
          </Panel>
          {pagination.pages > 1 && <div className="project-pagination"><button className="button button-secondary" type="button" disabled={pagination.page <= 1} onClick={() => { setLoading(true); setPagination((current) => ({ ...current, page: current.page - 1 })) }}>Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="button button-secondary" type="button" disabled={pagination.page >= pagination.pages} onClick={() => { setLoading(true); setPagination((current) => ({ ...current, page: current.page + 1 })) }}>Next</button></div>}
        </>
      )}
      <div className="table-footnote"><span><ShieldCheck size={14} /> Endpoint requests are governed by server-side network safety checks.</span><span>Live data</span></div>
    </div>
  )
}

export function MonitorDetailPage() {
  const { monitorId } = useParams()
  const { user } = useAuth()
  const [endpoint, setEndpoint] = useState(null)
  const [checks, setChecks] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [loadedId, setLoadedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [notice, setNotice] = useState('')
  const canManage = ['Admin', 'Developer'].includes(user?.role)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      try {
        const [endpointResult, checkResult] = await Promise.all([
          getMonitorRequest(monitorId),
          listMonitorChecks(monitorId, { page: pagination.page, limit: pagination.limit }),
        ])
        if (!active) return
        setEndpoint(endpointResult)
        setChecks(checkResult.checks)
        setPagination(checkResult.pagination)
        setError('')
      } catch (requestError) {
        if (active) setError(monitoringErrorMessage(requestError, 'load endpoint history'))
      } finally {
        if (active) {
          setLoadedId(monitorId)
          setLoading(false)
        }
      }
    }
    load()
    return () => { active = false }
  }, [monitorId, pagination.page, pagination.limit])

  async function checkNow() {
    setChecking(true)
    setError('')
    try {
      await runMonitorCheck(monitorId)
      setNotice('Manual check completed.')
      setPagination((current) => ({ ...current, page: 1 }))
    } catch (requestError) {
      setError(monitoringErrorMessage(requestError, 'run check'))
    } finally {
      setChecking(false)
    }
  }

  if (loading && loadedId !== monitorId) return <div className="page"><LoadingState label="Loading endpoint history…" /></div>
  if (!endpoint) return <div className="page"><PageHeading eyebrow="APIWATCH" title="Endpoint unavailable" description="This monitored endpoint could not be found." /><ErrorState message={error || 'Endpoint not found.'} /><Link className="button button-secondary inline-button" to="/monitoring">Back to monitoring</Link></div>

  const latest = checks[0]
  return (
    <div className="page">
      <div className="back-link-row"><Link to="/monitoring" className="back-link">← All endpoints</Link></div>
      {notice && <div className="project-notice" role="status">{notice}</div>}
      {error && <ErrorState message={error} />}
      <PageHeading eyebrow="APIWATCH" title={endpoint.name} description={`${endpoint.method || 'GET'} · ${endpoint.url}`} action={canManage && <ActionButton onClick={checkNow} disabled={checking || !endpoint.isActive}><RefreshCw size={15} /> {checking ? 'Checking…' : 'Check now'}</ActionButton>} />
      <div className="monitor-detail-summary"><Badge tone={monitorStatus(latest, endpoint.isActive) === 'Operational' ? 'green' : monitorStatus(latest, endpoint.isActive) === 'Failing' ? 'red' : 'slate'}>{monitorStatus(latest, endpoint.isActive)}</Badge><span>Expected status: {endpoint.expectedStatus || 200}</span><span>Timeout: {endpoint.timeout || 5000} ms</span><span>{pagination.total} historical checks</span></div>
      <Panel className="table-panel" title="Check history" subtitle="Failure reasons are sanitized by the backend; response bodies are not shown.">
        {loading ? <LoadingState label="Loading check history…" /> : <DataTable columns={['Result', 'HTTP status', 'Response time', 'Failure reason', 'Checked at']}>
          {checks.map((check) => <tr key={check._id}><td><Badge tone={check.success ? 'green' : 'red'}>{check.success ? 'Success' : 'Failure'}</Badge></td><td>{check.statusCode || '—'}</td><td>{check.responseTime == null ? '—' : `${check.responseTime} ms`}</td><td>{check.error || '—'}</td><td>{check.checkedAt ? new Date(check.checkedAt).toLocaleString() : '—'}</td></tr>)}
        </DataTable>}
      </Panel>
      {pagination.pages > 1 && <div className="project-pagination"><button className="button button-secondary" type="button" disabled={pagination.page <= 1 || loading} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="button button-secondary" type="button" disabled={pagination.page >= pagination.pages || loading} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div>}
    </div>
  )
}

export function IncidentsPage() {
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatingId, setUpdatingId] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true
    listIncidents({ page: pagination.page, limit: pagination.limit })
      .then((result) => {
        if (!active) return
        setItems(result.incidents)
        setPagination(result.pagination)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(monitoringErrorMessage(requestError, 'load incidents'))
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [pagination.page, pagination.limit, refreshKey])

  async function transitionIncident(incident, status) {
    setUpdatingId(incident._id)
    setError('')
    try {
      const updated = await updateIncidentRequest(incident._id, { status })
      setItems((current) => current.map((item) => item._id === incident._id ? updated : item))
      setNotice(status === 'Resolved' ? 'Incident resolved.' : 'Incident acknowledged.')
    } catch (requestError) {
      setError(monitoringErrorMessage(requestError, 'update incident'))
    } finally {
      setUpdatingId('')
    }
  }

  const openCount = items.filter((incident) => !['Resolved', 'Closed'].includes(incident.status)).length
  const resolvedCount = items.filter((incident) => ['Resolved', 'Closed'].includes(incident.status)).length

  return (
    <div className="page">
      <PageHeading eyebrow="APIWATCH" title="Incidents" description="Review endpoint failures, acknowledge ownership, and track recovery." />
      {notice && <div className="project-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}
      <div className="toolbar"><span className="project-result-count">{pagination.total} incidents</span><button className="button button-secondary" type="button" onClick={() => { setLoading(true); setRefreshKey((current) => current + 1) }} disabled={loading}><RefreshCw size={14} /> Refresh</button></div>
      <div className="stats-grid compact-stats"><StatCard label="Active incidents" value={openCount} note="Current page" icon={Activity} tone="orange" /><StatCard label="Resolved incidents" value={resolvedCount} note="Current page" icon={CheckCircle2} tone="green" /></div>
      {error && <ErrorState message={error} />}
      {loading ? <LoadingState label="Loading incidents…" /> : !error && items.length === 0 ? <Panel><EmptyState title="No incidents" description="Incidents will appear here when a monitored endpoint fails." /></Panel> : !error && (
        <>
          <SectionHeading title="Incident timeline" detail="Latest monitoring events" />
          <div className="incident-list">
            {items.map((incident) => {
              const isResolved = ['Resolved', 'Closed'].includes(incident.status)
              const isAcknowledged = incident.status === 'In Progress'
              return (
                <article className="incident-card" key={incident._id}>
                  <div className={`incident-indicator incident-${isResolved ? 'resolved' : incident.priority === 'Critical' || incident.priority === 'High' ? 'high' : 'active'}`}><Activity size={17} /></div>
                  <div className="incident-main"><div className="incident-meta"><span>{incident.status}</span><span>·</span><span>{new Date(incident.createdAt).toLocaleString()}</span></div><Link to={`/incidents/${incident._id}`}><h3>{incident.title || 'Endpoint monitoring incident'}</h3></Link><div className="incident-sub"><span>{incident.endpoint?.name || incident.monitoredEndpoint?.name || 'Monitored endpoint'}</span><span>·</span><span>{incident.description || 'Automatic monitoring incident'}</span></div></div>
                  <Badge>{incident.status}</Badge>
                  {!isAcknowledged && !isResolved && <button className="button button-secondary" type="button" disabled={updatingId === incident._id} onClick={() => transitionIncident(incident, 'In Progress')}>{updatingId === incident._id ? 'Saving…' : 'Acknowledge'}</button>}
                  {!isResolved && <button className="button button-primary" type="button" disabled={updatingId === incident._id} onClick={() => transitionIncident(incident, 'Resolved')}>Resolve</button>}
                </article>
              )
            })}
          </div>
          {pagination.pages > 1 && <div className="project-pagination"><button className="button button-secondary" type="button" disabled={pagination.page <= 1 || loading} onClick={() => { setLoading(true); setPagination((current) => ({ ...current, page: current.page - 1 })) }}>Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="button button-secondary" type="button" disabled={pagination.page >= pagination.pages || loading} onClick={() => { setLoading(true); setPagination((current) => ({ ...current, page: current.page + 1 })) }}>Next</button></div>}
        </>
      )}
      <div className="table-footnote"><span><AlertTriangle size={14} /> Repeated endpoint failures should remain within one active incident.</span><span>Live data</span></div>
    </div>
  )
}

export function IncidentDetailPage() {
  const { incidentId } = useParams()
  const [incident, setIncident] = useState(null)
  const [loadedId, setLoadedId] = useState('')
  const [errorState, setErrorState] = useState({ incidentId: '', message: '' })
  const [updating, setUpdating] = useState(false)
  const [notice, setNotice] = useState('')
  const error = errorState.incidentId === incidentId ? errorState.message : ''

  useEffect(() => {
    let active = true
    getIncidentRequest(incidentId)
      .then((result) => { if (active) setIncident(result) })
      .catch((requestError) => { if (active) setErrorState({ incidentId, message: monitoringErrorMessage(requestError, 'load incident') }) })
      .finally(() => { if (active) setLoadedId(incidentId) })
    return () => { active = false }
  }, [incidentId])

  async function setIncidentStatus(status) {
    setUpdating(true)
    try {
      setIncident(await updateIncidentRequest(incidentId, { status }))
      setNotice(status === 'Resolved' ? 'Incident resolved.' : 'Incident acknowledged.')
    } catch (requestError) {
      setErrorState({ incidentId, message: monitoringErrorMessage(requestError, 'update incident') })
    } finally {
      setUpdating(false)
    }
  }

  if (loadedId !== incidentId) return <div className="page"><LoadingState label="Loading incident…" /></div>
  if (!incident) return <div className="page"><PageHeading eyebrow="APIWATCH" title="Incident unavailable" description="This incident could not be found or you do not have access." /><ErrorState message={error || 'Incident not found.'} /><Link className="button button-secondary inline-button" to="/incidents">Back to incidents</Link></div>

  const resolved = ['Resolved', 'Closed'].includes(incident.status)
  return (
    <div className="page">
      <div className="back-link-row"><Link to="/incidents" className="back-link">← All incidents</Link></div>
      {notice && <div className="project-notice" role="status">{notice}</div>}
      {error && <ErrorState message={error} />}
      <PageHeading eyebrow="APIWATCH" title={incident.title || 'Endpoint monitoring incident'} description={incident.endpoint?.name || incident.monitoredEndpoint?.name || 'Monitoring incident'} />
      <div className="monitor-detail-summary"><Badge>{incident.status}</Badge><Badge>{incident.priority || 'Medium'} priority</Badge><span>Opened {new Date(incident.createdAt).toLocaleString()}</span></div>
      <Panel title="Incident details" subtitle="Endpoint failure and recovery information">
        <div className="bug-detail-content"><section><h3>Description</h3><p>{incident.description || 'No additional details provided.'}</p></section>{incident.failureReason && <section><h3>Sanitized failure reason</h3><p>{incident.failureReason}</p></section>}{incident.recoveredAt && <section><h3>Recovered</h3><p>{new Date(incident.recoveredAt).toLocaleString()}</p></section>}</div>
      </Panel>
      <div className="incident-detail-actions">{!resolved && incident.status !== 'In Progress' && <button className="button button-secondary" type="button" disabled={updating} onClick={() => setIncidentStatus('In Progress')}>Acknowledge incident</button>}{!resolved && <button className="button button-primary" type="button" disabled={updating} onClick={() => setIncidentStatus('Resolved')}>Resolve incident</button>}</div>
    </div>
  )
}

export function UsersPage() {
  const [users, setUsers] = useState([])
  const [roleCounts, setRoleCounts] = useState({})
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('Developer')

  useEffect(() => {
    let active = true
    listUsers({ page, limit: pagination.limit })
      .then((result) => {
        if (!active) return
        setUsers(result.users)
        setRoleCounts(result.roleCounts)
        setPagination(result.pagination)
        setLoadError('')
      })
      .catch((requestError) => {
        if (active) setLoadError(userErrorMessage(requestError, 'load'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [page, pagination.limit, refreshKey])

  async function submitUser(event) {
    event.preventDefault()
    if (saving) return

    setSaving(true)
    setFormError('')
    setNotice('')
    try {
      await createUser({ name, email, password, role })
      setName('')
      setEmail('')
      setPassword('')
      setRole('Developer')
      setPage(1)
      setNotice(`${role} account created.`)
      setLoading(true)
      setRefreshKey((version) => version + 1)
    } catch (requestError) {
      setFormError(userErrorMessage(requestError, 'create'))
    } finally {
      setSaving(false)
    }
  }

  const totalUsers = Object.values(roleCounts).reduce((total, count) => total + count, 0)

  return (
    <div className="page">
      <PageHeading eyebrow="ADMINISTRATION" title="Workspace users" description="Review account roles and provision Developer or Tester access." />
      <section className="stats-grid">
        <StatCard label="Total users" value={loading || loadError ? '—' : totalUsers} note="Across all supported roles" icon={Users} tone="violet" />
        <StatCard label="Admins" value={loading || loadError ? '—' : roleCounts.Admin || 0} note="Privileged accounts" icon={ShieldCheck} tone="red" />
        <StatCard label="Developers" value={loading || loadError ? '—' : roleCounts.Developer || 0} note="Public registration and Admin provisioning" icon={Command} tone="blue" />
        <StatCard label="Testers" value={loading || loadError ? '—' : roleCounts.Tester || 0} note="Provisioned by an Admin" icon={Bug} tone="green" />
      </section>

      <Panel title="Create an account" subtitle="Admin-only provisioning; this form cannot create another Admin.">
        {notice && <div className="project-notice" role="status">{notice}</div>}
        {formError && <ErrorState message={formError} />}
        <form className="project-form" onSubmit={submitUser}>
          <div className="project-form-grid">
            <label className="project-field">Full name
              <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} required autoComplete="name" />
            </label>
            <label className="project-field">Email
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required autoComplete="email" />
            </label>
            <label className="project-field">Temporary password
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required autoComplete="new-password" />
            </label>
            <label className="project-field">Role
              <select value={role} onChange={(event) => setRole(event.target.value)}>
                <option value="Developer">Developer</option>
                <option value="Tester">Tester</option>
              </select>
            </label>
          </div>
          <p className="field-hint">Passwords must be at least 8 characters and no more than 72 UTF-8 bytes.</p>
          <div className="project-form-actions">
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Creating…' : 'Create account'}</button>
          </div>
        </form>
      </Panel>

      <Panel title="Registered accounts" subtitle="Account email and role are visible to Admins only.">
        {loadError ? (
          <div className="health-load-error">
            <ErrorState message={loadError} />
            <button className="button button-secondary" type="button" onClick={() => { setLoading(true); setLoadError(''); setRefreshKey((version) => version + 1) }}>Retry</button>
          </div>
        ) : loading ? (
          <LoadingState label="Loading workspace users…" />
        ) : (
          <>
            <DataTable columns={['Name', 'Email', 'Role', 'Created']}>
              {users.map((account) => (
                <tr key={account._id}>
                  <td><strong>{account.name}</strong></td>
                  <td>{account.email}</td>
                  <td><Badge>{account.role}</Badge></td>
                  <td>{new Date(account.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </DataTable>
            {pagination.pages > 1 && (
              <div className="project-pagination">
                <button className="button button-secondary" type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1) }}>Previous</button>
                <span>Page {page} of {pagination.pages}</span>
                <button className="button button-secondary" type="button" disabled={page >= pagination.pages || loading} onClick={() => { setLoading(true); setPage((current) => current + 1) }}>Next</button>
              </div>
            )}
          </>
        )}
      </Panel>
    </div>
  )
}

export function AnalyticsPage() {
  const { user } = useAuth()
  const role = user?.role
  const userId = getEntityId(user)
  const dashboardData = useRoleDashboardData(role, userId)
  const projectHealth = useProjectHealthList()
  const portfolio = getPortfolioHealthSummary(projectHealth.items)
  const bugs = getRoleScopedBugs(role, userId, dashboardData.bugs)
  const tasks = role === 'Tester' ? [] : dashboardData.tasks
  const { completedTasks, taskCompletion } = summarizeTasks(tasks)
  const unresolvedBugs = bugs.filter((bug) => !['Resolved', 'Closed'].includes(bug.status)).length
  const activeMonitorCount = dashboardData.monitors.filter((monitor) => monitor.isActive).length
  const roleLabel = role === 'Admin'
    ? 'Workspace'
    : role === 'Developer'
      ? 'Owned project'
      : 'Reported bug'
  const portfolioNote = projectHealth.loading
    ? 'Loading accessible project scores'
    : projectHealth.error
      ? 'Project health is currently unavailable'
      : `${portfolio.scoredProjectCount} of ${portfolio.projectCount} projects scored · ${portfolio.coveragePercentage}% project coverage`

  return (
    <div className="page">
      <PageHeading eyebrow="INSIGHTS" title={`${roleLabel} analytics`} description="Current API-backed project health and workflow summaries. Historical trends are not available." />
      {(Object.keys(dashboardData.errors).length > 0) && (
        <div className="health-load-error">
          <ErrorState message="Some analytics could not be loaded." />
          <button className="button button-secondary" type="button" onClick={dashboardData.retry}>Retry data</button>
        </div>
      )}
      <section className="stats-grid">
        <StatCard label="Mean project health" value={projectHealth.loading || projectHealth.error || portfolio.score === null ? '—' : <Metric value={portfolio.score} suffix="/100" />} note={portfolioNote} icon={Gauge} tone="violet" />
        {role !== 'Tester' && <StatCard label="Task completion" value={dashboardData.loading || dashboardData.errors.tasks || taskCompletion === null ? '—' : <Metric value={taskCompletion} suffix="%" />} note={dashboardData.loading ? 'Loading tasks' : dashboardData.errors.tasks ? dashboardData.errors.tasks : `${completedTasks} of ${tasks.length} tasks completed`} icon={CheckCircle2} tone="green" />}
        <StatCard label="Unresolved bugs" value={dashboardData.loading || dashboardData.errors.bugs ? '—' : unresolvedBugs} note={dashboardData.loading ? 'Loading bug reports' : dashboardData.errors.bugs ? dashboardData.errors.bugs : role === 'Tester' ? 'Your open reports' : `${roleLabel} scope`} icon={Bug} tone="orange" />
        {role !== 'Tester' && <StatCard label="Active API monitors" value={dashboardData.loading || dashboardData.errors.monitors ? '—' : activeMonitorCount} note={dashboardData.loading ? 'Loading monitors' : dashboardData.errors.monitors ? dashboardData.errors.monitors : `${dashboardData.monitors.length} total endpoints`} icon={Activity} tone="blue" />}
      </section>
      <Panel title="Project health" subtitle="Live Health v1 scores and component coverage">
        <ProjectHealthList
          items={projectHealth.items}
          loading={projectHealth.loading}
          error={projectHealth.error}
          retry={projectHealth.retry}
          emptyMessage="Projects you can access will appear here with their current scores."
        />
      </Panel>
    </div>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login(email.trim(), password, rememberMe)
      navigate('/', { replace: true })
    } catch (error) {
      setError(getLoginErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-brand-row">
        <Link to="/" className="brand login-brand">
          <span className="brand-mark"><Command size={19} strokeWidth={2.5} /></span>
          <span>dev<span className="brand-light">nexus</span></span>
        </Link>
        <span className="login-secure"><ShieldCheck size={14} /> Secure workspace access</span>
      </div>

      <div className="login-content">
        <div className="login-card">
          <div className="login-card-heading">
            <div className="login-mark"><Command size={22} /></div>
            <h1>Welcome back</h1>
            <p>Sign in to your DevNexus workspace</p>
          </div>

          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Work email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <div className="password-label">
              <label htmlFor="password">Password</label>
              <span className="password-reset-note">Ask your workspace Admin to reset your access.</span>
            </div>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <label className="remember-check">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
              />
              <span>Keep me signed in</span>
            </label>

            {error && <p role="alert" className="login-error">{error}</p>}

            <button
              className="button button-primary login-submit"
              type="submit"
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign in'}
              <ArrowRight size={16} />
            </button>
          </form>

          <p className="login-footnote">Sign in securely to your DevNexus workspace.</p>
          <p className="auth-switch">New to DevNexus? <Link to="/register">Create an account</Link></p>
        </div>

        <div className="login-caption">
          <span className="login-caption-mark"><Activity size={15} /></span>
          One clear view of your software health.
        </div>
      </div>

      <div className="login-footer">
        <span>© 2025 DevNexus</span>
      </div>
    </div>
  )
}

export function RegistrationPage() {
  const { register } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [registered, setRegistered] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    setSubmitError('')
    const validationErrors = getRegistrationValidationErrors({
      name,
      email,
      password,
      confirmPassword,
    })
    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) return

    setSubmitting(true)
    try {
      await register(name.trim(), email.trim(), password)
      setRegistered(true)
      setPassword('')
      setConfirmPassword('')
    } catch (error) {
      setSubmitError(getRegistrationErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-brand-row">
        <Link to="/login" className="brand login-brand">
          <span className="brand-mark"><Command size={19} strokeWidth={2.5} /></span>
          <span>dev<span className="brand-light">nexus</span></span>
        </Link>
        <span className="login-secure"><ShieldCheck size={14} /> Secure workspace access</span>
      </div>

      <div className="login-content">
        <div className="login-card register-card">
          <div className="login-card-heading">
            <div className="login-mark"><Command size={22} /></div>
            <h1>Create your account</h1>
            <p>Join your team on DevNexus</p>
          </div>

          {registered ? (
            <div className="registration-success" role="status">
              <CheckCircle2 size={22} />
              <strong>Your account is ready.</strong>
              <span>Sign in with your new credentials to continue.</span>
              <Link className="button button-primary" to="/login">Go to sign in <ArrowRight size={15} /></Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <label htmlFor="register-name">Full name</label>
              <input
                id="register-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'register-name-error' : undefined}
                required
              />
              {errors.name && <span className="field-error" id="register-name-error">{errors.name}</span>}

              <label htmlFor="register-email">Email</label>
              <input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'register-email-error' : undefined}
                required
              />
              {errors.email && <span className="field-error" id="register-email-error">{errors.email}</span>}

              <label htmlFor="register-password">Password</label>
              <input
                id="register-password"
                name="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'register-password-error' : 'register-password-hint'}
                required
              />
              {errors.password
                ? <span className="field-error" id="register-password-error">{errors.password}</span>
                : <span className="field-hint" id="register-password-hint">At least 8 characters; maximum 72 UTF-8 bytes.</span>}

              <label htmlFor="register-confirm-password">Confirm password</label>
              <input
                id="register-confirm-password"
                name="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={errors.confirmPassword ? 'register-confirm-error' : undefined}
                required
              />
              {errors.confirmPassword && <span className="field-error" id="register-confirm-error">{errors.confirmPassword}</span>}

              {submitError && <p role="alert" className="login-error">{submitError}</p>}

              <button
                className="button button-primary login-submit"
                type="submit"
                disabled={submitting}
              >
                {submitting ? 'Creating account...' : 'Create account'}
                <ArrowRight size={16} />
              </button>
            </form>
          )}

          <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
        </div>

        <div className="login-caption">
          <span className="login-caption-mark"><Activity size={15} /></span>
          One clear view of your software health.
        </div>
      </div>

      <div className="login-footer">
        <span>© 2025 DevNexus</span>
      </div>
    </div>
  )
}

export function ModulePlaceholder({ title }) {
  return <div className="page"><PageHeading title={title} /><ErrorState message="This section is unavailable in the current demo." /><EmptyState title="No live data connected" description="Connect the relevant backend endpoints to load workspace records." /></div>
}
