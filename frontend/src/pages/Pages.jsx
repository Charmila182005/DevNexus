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
  Filter,
  FolderKanban,
  Gauge,
  Plus,
  RefreshCw,
  ShieldCheck,
  Signal,
  Trash2,
  X,
} from 'lucide-react'
import {
  Badge,
  DataTable,
  DemoNotice,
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
  if (!error.response) return 'Unable to reach the project service. Check your connection.'
  return `Unable to ${action} the project right now. Please try again later.`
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

function getDashboardMetrics(items) {
  const totals = {
    completedTasks: 0,
    totalTasks: 0,
    unresolvedBugs: 0,
    hasBugData: false,
    activeEndpointCount: 0,
    apiAvailabilityTotal: 0,
    endpointsWithChecks: 0,
  }

  for (const item of items) {
    const components = item.health?.components
    const taskComponent = components?.tasks
    const bugComponent = components?.bugs
    const apiComponent = components?.apiAvailability

    if (Number.isFinite(taskComponent?.sampleCount) && Number.isFinite(taskComponent?.completedCount)) {
      totals.totalTasks += taskComponent.sampleCount
      totals.completedTasks += taskComponent.completedCount
    }

    if (bugComponent?.available === true && Number.isFinite(bugComponent.unresolvedCount)) {
      totals.unresolvedBugs += bugComponent.unresolvedCount
      totals.hasBugData = true
    }

    if (Number.isFinite(apiComponent?.activeEndpointCount)) {
      totals.activeEndpointCount += apiComponent.activeEndpointCount
    }

    if (
      apiComponent?.available === true
      && Number.isFinite(apiComponent.score)
      && Number.isFinite(apiComponent.endpointsWithChecks)
      && apiComponent.endpointsWithChecks > 0
    ) {
      totals.apiAvailabilityTotal += apiComponent.score * apiComponent.endpointsWithChecks
      totals.endpointsWithChecks += apiComponent.endpointsWithChecks
    }
  }

  return {
    ...totals,
    taskCompletion: totals.totalTasks > 0
      ? (totals.completedTasks / totals.totalTasks) * 100
      : null,
    unresolvedBugs: totals.hasBugData ? totals.unresolvedBugs : null,
    apiAvailability: totals.endpointsWithChecks > 0
      ? totals.apiAvailabilityTotal / totals.endpointsWithChecks
      : null,
  }
}

function dashboardMetricNote(loading, error, availableNote) {
  if (loading) return 'Loading live project data'
  if (error) return 'Unavailable: project health data could not be loaded'
  return availableNote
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
  const portfolio = getPortfolioHealthSummary(projectHealth.items)
  const metrics = getDashboardMetrics(projectHealth.items)
  const now = new Date()
  const greeting = now.getHours() < 12
    ? 'Good morning'
    : now.getHours() < 18
      ? 'Good afternoon'
      : 'Good evening'
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now).toUpperCase()
  const portfolioNote = projectHealth.loading
    ? 'Loading accessible project scores'
    : projectHealth.error
      ? 'Project health is currently unavailable'
      : `${portfolio.scoredProjectCount} of ${portfolio.projectCount} projects scored · ${portfolio.coveragePercentage}% project coverage`
  const taskNote = metrics.totalTasks > 0
    ? `${metrics.completedTasks} of ${metrics.totalTasks} tasks across accessible projects`
    : 'No task data available'
  const bugNote = metrics.unresolvedBugs === null
    ? 'Bug data unavailable'
    : 'Across accessible projects'
  const apiNote = metrics.endpointsWithChecks > 0
    ? `Trailing 30 days · ${metrics.endpointsWithChecks} monitored endpoints`
    : metrics.activeEndpointCount > 0
      ? 'No checks in the last 30 days'
      : 'No active monitored endpoints'
  const canCreateProject = user?.role === 'Admin' || user?.role === 'Developer'

  return (
    <div className="page">
      <PageHeading
        eyebrow={dateLabel}
        title={`${greeting}, ${user?.name || 'there'}`}
        description="Here’s what’s happening across your workspace today."
        action={canCreateProject && (
          <ActionButton onClick={() => navigate('/projects', { state: { openCreate: true } })}>
            <Plus size={16} /> New project
          </ActionButton>
        )}
      />

      <section className="stats-grid">
        <StatCard label="Mean project health" value={projectHealth.loading || projectHealth.error || portfolio.score === null ? '—' : <Metric value={portfolio.score} suffix="/100" />} note={portfolioNote} icon={Gauge} tone="violet" />
        <StatCard
          label="Tasks completed"
          value={projectHealth.loading || projectHealth.error || metrics.taskCompletion === null
            ? '—'
            : <Metric value={Math.round(metrics.taskCompletion)} suffix="%" />}
          note={dashboardMetricNote(projectHealth.loading, projectHealth.error, taskNote)}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Unresolved bugs"
          value={projectHealth.loading || projectHealth.error || metrics.unresolvedBugs === null
            ? '—'
            : metrics.unresolvedBugs}
          note={dashboardMetricNote(projectHealth.loading, projectHealth.error, bugNote)}
          icon={Bug}
          tone="orange"
        />
        <StatCard
          label="API availability"
          value={projectHealth.loading || projectHealth.error || metrics.apiAvailability === null
            ? '—'
            : <Metric value={metrics.apiAvailability.toFixed(1)} suffix="%" />}
          note={dashboardMetricNote(projectHealth.loading, projectHealth.error, apiNote)}
          icon={Activity}
          tone="blue"
        />
      </section>

      <div className="dashboard-grid">
        <Panel title="Project health" subtitle="Current Health v1 scores for accessible projects" action={<Link className="panel-link" to="/projects">All projects <ArrowRight size={14} /></Link>}>
          <div className="health-summary">
            <div><strong>{projectHealth.loading || projectHealth.error || portfolio.score === null ? '—' : portfolio.score}</strong><span>/100 mean</span></div>
          </div>
          <p className="health-summary-note">{portfolioNote}</p>
          <ProjectHealthList
            items={projectHealth.items}
            loading={projectHealth.loading}
            error={projectHealth.error}
            retry={projectHealth.retry}
            emptyMessage="Projects you can access will appear here with their current scores."
          />
        </Panel>
      </div>

      <div className="dashboard-grid lower-grid">
        <Panel title="Recent activity" subtitle="No activity feed is connected">
          <EmptyState
            title="Activity feed not connected"
            description="Live team activity will appear here when an activity feed is available."
          />
        </Panel>
        <Panel
          title="API health"
          subtitle="Open Monitoring for live endpoint checks"
          action={<Link className="panel-link" to="/monitoring">View all <ArrowRight size={14} /></Link>}
        >
          <EmptyState
            title="Dashboard endpoint preview not connected"
            description="Open API Monitoring to view real endpoints and their latest checks."
          />
        </Panel>
      </div>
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
      {error && <ErrorState message={error} />}
      {formOpen && <ProjectForm project={editingProject} onCancel={() => { setFormOpen(false); setEditingProject(null); setFormError('') }} onSubmit={saveProject} submitting={saving} error={formError} />}
      {!loading && !error && items.length > 0 && <div className="toolbar"><span className="project-result-count">{pagination.total} {pagination.total === 1 ? 'project' : 'projects'}</span><button className="button button-secondary" type="button" onClick={() => loadProjects()}><RefreshCw size={14} /> Refresh</button></div>}
      {loading ? <LoadingState label="Loading your projects…" /> : !error && items.length === 0 ? (
        <Panel><EmptyState title="No projects yet" description={canCreate ? 'Create a project to start organizing your team’s work.' : 'Projects you own will appear here.'} />{canCreate && <div className="empty-action"><ActionButton onClick={beginCreate}><Plus size={15} /> Create your first project</ActionButton></div>}</Panel>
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
  const navigate = useNavigate()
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
  const canManageTasks = ['Admin', 'Developer'].includes(user?.role)
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: TASK_PAGE_SIZE, total: 0, pages: 0 })
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [taskListError, setTaskListError] = useState('')
  const [actionError, setActionError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [updatingTaskId, setUpdatingTaskId] = useState('')
  const [projectsForForm, setProjectsForForm] = useState([])
  const [loadingProjects, setLoadingProjects] = useState(false)
  const [projectError, setProjectError] = useState('')
  const [projectRequestVersion, setProjectRequestVersion] = useState(0)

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
        <button className="button button-secondary" type="button"><Filter size={15} /> Filters</button>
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
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 })
  const [filters, setFilters] = useState({ status: '', severity: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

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

export function AnalyticsPage() {
  const completion = [64, 72, 68, 79, 74, 88, 82, 92, 85, 98, 91, 100]
  const projectHealth = useProjectHealthList()
  const portfolio = getPortfolioHealthSummary(projectHealth.items)
  const portfolioNote = projectHealth.loading
    ? 'Loading accessible project scores'
    : projectHealth.error
      ? 'Project health is currently unavailable'
      : `${portfolio.scoredProjectCount} of ${portfolio.projectCount} projects scored · ${portfolio.coveragePercentage}% project coverage`

  return (
    <div className="page">
      <PageHeading eyebrow="INSIGHTS" title="Analytics" description="Understand delivery trends and operational health across your workspace." action={<button className="button button-secondary">Last 30 days <span>⌄</span></button>} />
      <DemoNotice>Delivery and incident metrics remain sample data; project health scores are live. No historical health snapshots are available.</DemoNotice>
      <div className="stats-grid"><StatCard label="Mean project health" value={projectHealth.loading || projectHealth.error || portfolio.score === null ? '—' : <Metric value={portfolio.score} suffix="/100" />} note={portfolioNote} icon={Gauge} tone="violet" /><StatCard label="Task completion" value={<Metric value="85" suffix="%" />} change="12.5%" note="vs. previous period" icon={CheckCircle2} tone="green" /><StatCard label="Mean time to resolve" value={<Metric value="3.2" suffix="h" />} change="18%" note="improvement" icon={Clock3} tone="blue" trend="down" /><StatCard label="Incident-free days" value="12" note="Current streak" icon={ShieldCheck} tone="orange" /></div>
      <div className="dashboard-grid analytics-grid">
        <Panel title="Delivery trend" subtitle="Tasks completed per week" className="delivery-panel">
          <div className="delivery-chart"><div className="delivery-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><div className="bar-chart">{completion.map((value, index) => <div className="bar-column" key={index}><div className="bar-track"><span style={{ height: `${value}%` }} /></div><small>{['W1', 'W2', 'W3', 'W4'][index % 4]}</small></div>)}</div></div>
          <div className="chart-total"><span><i className="legend-health" />Completed tasks</span><strong>128 <small>+12.5% vs. last period</small></strong></div>
        </Panel>
        <Panel title="Health by project" subtitle="Current scores, coverage, and component breakdown">
          <ProjectHealthList
            items={projectHealth.items}
            loading={projectHealth.loading}
            error={projectHealth.error}
            retry={projectHealth.retry}
            emptyMessage="Projects you can access will appear here with their current scores."
          />
        </Panel>
      </div>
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
              <a href="#forgot">Forgot password?</a>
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

          <div className="login-divider"><span>OR</span></div>
          <button className="button button-secondary login-sso" type="button" disabled>
            Continue with SSO
          </button>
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
        <span><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#support">Support</a></span>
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
        <span><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#support">Support</a></span>
      </div>
    </div>
  )
}

export function ModulePlaceholder({ title }) {
  return <div className="page"><PageHeading title={title} /><ErrorState message="This section is unavailable in the current demo." /><EmptyState title="No live data connected" description="Connect the relevant backend endpoints to load workspace records." /></div>
}
