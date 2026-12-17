import { Link, useParams } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  AlertTriangle,
  Bug,
  Check,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Command,
  ExternalLink,
  Filter,
  FolderKanban,
  Gauge,
  ListTodo,
  Plus,
  ShieldCheck,
  Signal,
  Zap,
} from 'lucide-react'
import {
  activities,
  bugs,
  endpoints,
  healthHistory,
  incidents,
  projects,
  tasks,
} from '../data/mockData'
import {
  AvatarStack,
  Badge,
  DataTable,
  DemoNotice,
  EmptyState,
  ErrorState,
  PageHeading,
  Panel,
  SectionHeading,
  StatCard,
} from '../components/UI'

function ActionButton({ children, secondary = false, ...props }) {
  return <button className={`button ${secondary ? 'button-secondary' : 'button-primary'}`} {...props}>{children}</button>
}

function Metric({ value, suffix }) {
  return <>{value}{suffix && <span className="value-suffix">{suffix}</span>}</>
}

function ProjectMark({ project, large = false }) {
  return <span className={`project-mark project-${project.color} ${large ? 'project-mark-large' : ''}`}>{project.initials}</span>
}

function ActivityList() {
  return (
    <div className="activity-list">
      {activities.map((activity, index) => (
        <div className="activity-item" key={`${activity.initials}-${index}`}>
          <div className={`avatar ${activity.color}`}>{activity.initials}</div>
          <div className="activity-copy"><p><strong>{activity.person}</strong> {activity.action} {activity.target && <b>{activity.target}</b>} {activity.context}</p><span>{activity.time}</span></div>
          <span className={`activity-marker marker-${activity.marker}`} />
        </div>
      ))}
    </div>
  )
}

function HealthChart() {
  const points = healthHistory.map((value, index) => `${(index / (healthHistory.length - 1)) * 100},${100 - value}`).join(' ')
  const areaPoints = `0,100 ${points} 100,100`
  return (
    <div className="health-chart">
      <div className="chart-legend"><span><i className="legend-health" />Health score</span><span><i className="legend-average" />Team average</span></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Project health score trend rising over the last 30 days">
        <defs><linearGradient id="healthFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#6758e8" stopOpacity=".18" /><stop offset="100%" stopColor="#6758e8" stopOpacity="0" /></linearGradient></defs>
        {[20, 40, 60, 80].map((line) => <line key={line} x1="0" x2="100" y1={line} y2={line} className="chart-grid" />)}
        <line x1="0" x2="100" y1="53" y2="53" className="chart-average" />
        <polygon points={areaPoints} fill="url(#healthFill)" />
        <polyline points={points} className="chart-line" />
      </svg>
      <div className="chart-x-labels"><span>May 20</span><span>May 27</span><span>Jun 3</span><span>Jun 10</span><span>Jun 19</span></div>
    </div>
  )
}

export function DashboardPage() {
  return (
    <div className="page">
      <PageHeading eyebrow="THURSDAY, JUNE 19, 2025" title="Good morning, Jordan" description="Here’s what’s happening across your workspace today." action={<ActionButton><Plus size={16} /> New project</ActionButton>} />
      <DemoNotice />

      <section className="stats-grid">
        <StatCard label="Project health" value={<Metric value="82" suffix="/100" />} change="4.8%" note="vs. last month" icon={Gauge} tone="violet" />
        <StatCard label="Tasks completed" value={<Metric value="85" suffix="%" />} change="12.5%" note="this sprint" icon={CheckCircle2} tone="green" />
        <StatCard label="Unresolved bugs" value="22" change="3 fewer" note="vs. last week" icon={Bug} tone="orange" trend="down" />
        <StatCard label="API uptime" value={<Metric value="99.8" suffix="%" />} change="0.2%" note="last 30 days" icon={Activity} tone="blue" />
      </section>

      <div className="dashboard-grid">
        <Panel title="Workspace health" subtitle="Project health score over the last 30 days" className="health-panel" action={<button className="text-button">Last 30 days <span>⌄</span></button>}>
          <div className="health-summary"><div><strong>82</strong><span>/100</span></div><span className="health-positive"><ArrowUpRight size={14} /> 4.8%</span></div>
          <HealthChart />
        </Panel>
        <Panel title="Project overview" subtitle="Health across active projects" action={<Link className="panel-link" to="/projects">All projects <ArrowRight size={14} /></Link>}>
          <div className="project-overview-list">
            {projects.slice(0, 4).map((project) => (
              <Link to={`/projects/${project.id}`} className="project-overview-row" key={project.id}>
                <ProjectMark project={project} />
                <div className="project-overview-info"><strong>{project.name}</strong><span>{project.tasks} tasks</span></div>
                <div className="mini-health"><div className="mini-health-track"><span style={{ width: `${project.health}%` }} /></div><b>{project.health}</b></div>
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="dashboard-grid lower-grid">
        <Panel title="Recent activity" subtitle="Latest updates from your team" action={<button className="icon-button subtle-icon" aria-label="More activity options">···</button>}>
          <ActivityList />
        </Panel>
        <Panel title="API health" subtitle="Current status of monitored endpoints" action={<Link className="panel-link" to="/monitoring">View all <ArrowRight size={14} /></Link>}>
          <div className="endpoint-preview">
            {endpoints.slice(0, 3).map((endpoint) => <div className="endpoint-preview-row" key={endpoint.name}><span className={`status-pulse ${endpoint.status === 'Degraded' ? 'pulse-warn' : ''}`} /><span className="endpoint-preview-name">{endpoint.name}</span><span className="response-time">{endpoint.response}</span><Badge>{endpoint.status}</Badge></div>)}
          </div>
        </Panel>
      </div>
    </div>
  )
}

export function ProjectsPage() {
  return (
    <div className="page">
      <PageHeading eyebrow="DEV PULSE" title="Projects" description="Keep an eye on delivery, health, and momentum across your teams." action={<ActionButton><Plus size={16} /> New project</ActionButton>} />
      <DemoNotice />
      <div className="toolbar"><div className="filter-tabs"><button className="filter-tab active">All projects <span>4</span></button><button className="filter-tab">My projects <span>2</span></button></div><button className="button button-secondary"><Filter size={15} /> Filter</button></div>
      <div className="project-card-grid">
        {projects.map((project) => (
          <article className="project-card" key={project.id}>
            <div className="project-card-top"><ProjectMark project={project} large /><button className="icon-button subtle-icon" aria-label={`More options for ${project.name}`}>···</button></div>
            <Link to={`/projects/${project.id}`} className="project-card-title">{project.name}</Link>
            <p className="project-description">{project.description}</p>
            <div className="project-health-line"><span>Project health</span><strong>{project.health}<small> / 100</small></strong></div>
            <div className="health-track"><span className={`health-fill ${project.health < 70 ? 'health-fill-warn' : ''}`} style={{ width: `${project.health}%` }} /></div>
            <div className="project-card-metrics"><span><Check size={14} /> {project.tasks} tasks</span><span><Bug size={14} /> {project.bugs} bugs</span></div>
            <div className="project-card-footer"><AvatarStack names={project.team} /><Badge>{project.status}</Badge></div>
          </article>
        ))}
      </div>
      <div className="project-summary-strip"><span><FolderKanban size={16} /> 4 projects in this workspace</span><span>Project metrics are preview data</span></div>
    </div>
  )
}

export function ProjectDetailPage() {
  const { projectId } = useParams()
  const project = projects.find((item) => item.id === projectId)

  if (!project) {
    return <div className="page"><PageHeading title="Project not found" description="This project is not in the demo workspace." /><Link className="button button-secondary inline-button" to="/projects">Back to projects</Link></div>
  }

  return (
    <div className="page">
      <div className="back-link-row"><Link to="/projects" className="back-link">← All projects</Link><span className="demo-inline">DEMO PROJECT</span></div>
      <PageHeading title={project.name} description={project.description} action={<ActionButton secondary><ExternalLink size={15} /> Project settings</ActionButton>} />
      <DemoNotice />
      <div className="project-detail-banner"><ProjectMark project={project} large /><div><span className="eyebrow">PROJECT HEALTH</span><div className="detail-score">{project.health}<span> / 100</span></div></div><Badge>{project.status}</Badge><div className="detail-banner-spacer" /><AvatarStack names={project.team} /></div>
      <div className="stats-grid detail-stats">
        <StatCard label="Tasks completed" value={project.tasks.split(' / ')[0]} note={`of ${project.tasks.split(' / ')[1]} total tasks`} icon={ListTodo} tone="blue" />
        <StatCard label="Unresolved bugs" value={project.bugs} note="Across all severities" icon={Bug} tone="orange" />
        <StatCard label="API uptime" value={project.uptime} note="Last 30 days" icon={Signal} tone="green" />
        <StatCard label="Team members" value={project.team.length} note="Contributing members" icon={FolderKanban} tone="violet" />
      </div>
      <SectionHeading title="Project tasks" detail="A preview of recent work" action={<Link to="/tasks" className="panel-link">View tasks <ArrowRight size={14} /></Link>} />
      <TaskTable rows={tasks.filter((task) => task.project === project.name).slice(0, 3)} />
    </div>
  )
}

function TaskTable({ rows }) {
  return (
    <Panel className="table-panel">
      <DataTable columns={['Task', 'Project', 'Assignee', 'Due date', 'Priority', 'Status']}>
        {rows.map((task) => <tr key={task.title}><td><span className="task-title-cell"><CircleDashed size={16} />{task.title}</span></td><td>{task.project}</td><td><span className="table-assignee"><span className="avatar avatar-small">{task.initials}</span>{task.assignee}</span></td><td>{task.due}</td><td><Badge tone={task.priority === 'High' ? 'red' : task.priority === 'Medium' ? 'amber' : 'slate'}>{task.priority}</Badge></td><td><Badge>{task.status}</Badge></td></tr>)}
      </DataTable>
    </Panel>
  )
}

export function TasksPage() {
  return (
    <div className="page">
      <PageHeading eyebrow="DEVPULSE" title="Tasks" description="Plan the work, keep momentum, and see what’s next." action={<ActionButton><Plus size={16} /> New task</ActionButton>} />
      <DemoNotice />
      <div className="toolbar"><div className="filter-tabs"><button className="filter-tab active">All tasks <span>5</span></button><button className="filter-tab">My tasks <span>2</span></button><button className="filter-tab">Completed</button></div><button className="button button-secondary"><Filter size={15} /> Filters</button></div>
      <TaskTable rows={tasks} />
      <div className="table-footnote"><span><CircleDashed size={14} /> Showing 5 sample tasks</span><span>Task creation will be available with backend integration</span></div>
    </div>
  )
}

export function BugReportsPage() {
  return (
    <div className="page">
      <PageHeading eyebrow="REPROFLOW" title="Bug reports" description="Triage reports and give your team the context to fix issues faster." action={<ActionButton><Plus size={16} /> Report a bug</ActionButton>} />
      <DemoNotice />
      <div className="stats-grid compact-stats"><StatCard label="Open reports" value="22" note="Across all projects" icon={Bug} tone="orange" /><StatCard label="Critical severity" value="3" note="Need attention" icon={Zap} tone="red" /><StatCard label="Avg. ReproScore" value={<Metric value="78" suffix="%" />} change="6.2%" note="this month" icon={ShieldCheck} tone="violet" /><StatCard label="Resolved this week" value="8" change="2 more" note="vs. last week" icon={CheckCircle2} tone="green" /></div>
      <div className="toolbar"><div className="filter-tabs"><button className="filter-tab active">All reports <span>4</span></button><button className="filter-tab">Open <span>2</span></button><button className="filter-tab">Resolved</button></div><button className="button button-secondary"><Filter size={15} /> Filter</button></div>
      <Panel className="table-panel">
        <DataTable columns={['Report', 'Project', 'Severity', 'ReproScore', 'Reporter', 'Status', 'Reported']}>
          {bugs.map((bug) => <tr key={bug.id}><td><div className="bug-name"><strong>{bug.title}</strong><span>{bug.id}</span></div></td><td>{bug.project}</td><td><Badge tone={bug.severity === 'Critical' ? 'red' : bug.severity === 'High' ? 'amber' : bug.severity === 'Low' ? 'slate' : 'blue'}>{bug.severity}</Badge></td><td><span className="repro-score"><span>{bug.repro}%</span><i><b style={{ width: `${bug.repro}%` }} /></i></span></td><td>{bug.reporter}</td><td><Badge>{bug.status}</Badge></td><td>{bug.time}</td></tr>)}
        </DataTable>
      </Panel>
      <div className="table-footnote"><span><Bug size={14} /> ReproScore estimates report completeness, not confirmed reproducibility.</span><span>Sample reports</span></div>
    </div>
  )
}

export function ApiMonitoringPage() {
  return (
    <div className="page">
      <PageHeading eyebrow="APIWATCH" title="API monitoring" description="A clear view of endpoint availability and response times." action={<ActionButton><Plus size={16} /> Add endpoint</ActionButton>} />
      <DemoNotice />
      <div className="monitor-summary"><div className="monitor-summary-icon"><Activity size={20} /></div><div><strong>All systems operational</strong><span>3 of 4 endpoints are responding normally</span></div><div className="monitor-summary-right"><span>Overall uptime</span><strong>99.8%</strong></div></div>
      <div className="stats-grid compact-stats"><StatCard label="Monitored endpoints" value="4" note="Across 3 projects" icon={Signal} tone="blue" /><StatCard label="Avg. response time" value={<Metric value="256" suffix="ms" />} change="18 ms" note="faster this week" icon={Clock3} tone="violet" trend="down" /><StatCard label="Incidents this month" value="3" note="1 currently investigating" icon={AlertTriangle} tone="orange" /><StatCard label="Checks today" value="2,880" note="Every 5 minutes" icon={CheckCircle2} tone="green" /></div>
      <Panel className="table-panel" title="Monitored endpoints" subtitle="Availability checks shown are sample data">
        <DataTable columns={['Endpoint', 'Project', 'Status', 'Uptime (30d)', 'Response time', 'Last checked']}>
          {endpoints.map((endpoint, index) => <tr key={endpoint.name}><td><div className="endpoint-cell"><span className={`status-pulse ${endpoint.status === 'Degraded' ? 'pulse-warn' : ''}`} /><div><strong>{endpoint.name}</strong><span><em>{endpoint.method}</em> {endpoint.path}</span></div></div></td><td>{projects[index % projects.length].name}</td><td><Badge>{endpoint.status}</Badge></td><td><span className={endpoint.status === 'Degraded' ? 'text-warning' : 'text-positive'}>{endpoint.uptime}</span></td><td>{endpoint.response}</td><td>{endpoint.checked}</td></tr>)}
        </DataTable>
      </Panel>
    </div>
  )
}

export function IncidentsPage() {
  return (
    <div className="page">
      <PageHeading eyebrow="APIWATCH" title="Incidents" description="Investigate API disruptions and keep stakeholders in the loop." action={<ActionButton secondary><Filter size={15} /> Filter</ActionButton>} />
      <DemoNotice />
      <div className="stats-grid compact-stats"><StatCard label="Active incidents" value="2" note="Across 2 projects" icon={Activity} tone="orange" /><StatCard label="Avg. resolution time" value={<Metric value="32" suffix="min" />} change="8 min" note="faster this month" icon={Clock3} tone="green" trend="down" /><StatCard label="Resolved this month" value="12" change="3 more" note="vs. last month" icon={CheckCircle2} tone="blue" /></div>
      <SectionHeading title="Incident timeline" detail="Latest disruptions across monitored services" />
      <div className="incident-list">
        {incidents.map((incident) => <article className="incident-card" key={incident.id}><div className={`incident-indicator incident-${incident.status === 'Resolved' ? 'resolved' : incident.severity === 'High' ? 'high' : 'active'}`}><Activity size={17} /></div><div className="incident-main"><div className="incident-meta"><span>{incident.id}</span><span>·</span><span>{incident.started}</span></div><h3>{incident.title}</h3><div className="incident-sub"><span>{incident.project}</span><span>·</span><span>{incident.duration}</span></div></div><Badge>{incident.status}</Badge><Badge tone={incident.severity === 'High' ? 'red' : incident.severity === 'Medium' ? 'amber' : 'slate'}>{incident.severity}</Badge><ArrowRight size={16} className="incident-arrow" /></article>)}
      </div>
    </div>
  )
}

export function AnalyticsPage() {
  const completion = [64, 72, 68, 79, 74, 88, 82, 92, 85, 98, 91, 100]
  return (
    <div className="page">
      <PageHeading eyebrow="INSIGHTS" title="Analytics" description="Understand delivery trends and operational health across your workspace." action={<button className="button button-secondary">Last 30 days <span>⌄</span></button>} />
      <DemoNotice />
      <div className="stats-grid"><StatCard label="Overall health score" value={<Metric value="82" suffix="/100" />} change="4.8%" note="vs. previous period" icon={Gauge} tone="violet" /><StatCard label="Task completion" value={<Metric value="85" suffix="%" />} change="12.5%" note="vs. previous period" icon={CheckCircle2} tone="green" /><StatCard label="Mean time to resolve" value={<Metric value="3.2" suffix="h" />} change="18%" note="improvement" icon={Clock3} tone="blue" trend="down" /><StatCard label="Incident-free days" value="12" note="Current streak" icon={ShieldCheck} tone="orange" /></div>
      <div className="dashboard-grid analytics-grid">
        <Panel title="Delivery trend" subtitle="Tasks completed per week" className="delivery-panel">
          <div className="delivery-chart"><div className="delivery-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><div className="bar-chart">{completion.map((value, index) => <div className="bar-column" key={index}><div className="bar-track"><span style={{ height: `${value}%` }} /></div><small>{['W1', 'W2', 'W3', 'W4'][index % 4]}</small></div>)}</div></div>
          <div className="chart-total"><span><i className="legend-health" />Completed tasks</span><strong>128 <small>+12.5% vs. last period</small></strong></div>
        </Panel>
        <Panel title="Health by project" subtitle="Current project scores">
          <div className="health-breakdown">{projects.map((project) => <div className="health-breakdown-row" key={project.id}><ProjectMark project={project} /><span>{project.name}</span><div className="mini-health-track"><span style={{ width: `${project.health}%` }} /></div><strong>{project.health}</strong></div>)}</div>
        </Panel>
      </div>
      <Panel className="insight-callout"><span className="insight-icon"><Zap size={18} /></span><div><strong>Workspace insight</strong><p>Project health has improved by 4.8% this month. Billing service may benefit from a closer look at its open bug reports.</p></div><Link to="/projects/billing" className="panel-link">Explore project <ArrowRight size={14} /></Link></Panel>
    </div>
  )
}

export function LoginPage() {
  return (
    <div className="login-page">
      <div className="login-brand-row"><Link to="/" className="brand login-brand"><span className="brand-mark"><Command size={19} strokeWidth={2.5} /></span><span>dev<span className="brand-light">nexus</span></span></Link><span className="login-secure"><ShieldCheck size={14} /> Secure workspace access</span></div>
      <div className="login-content">
        <div className="login-card">
          <div className="login-card-heading"><div className="login-mark"><Command size={22} /></div><h1>Welcome back</h1><p>Sign in to your DevNexus workspace</p></div>
          <form onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="email">Work email</label><input id="email" type="email" autoComplete="email" placeholder="you@company.com" required />
            <div className="password-label"><label htmlFor="password">Password</label><a href="#forgot">Forgot password?</a></div><input id="password" type="password" autoComplete="current-password" placeholder="Enter your password" required />
            <label className="remember-check"><input type="checkbox" /> <span>Keep me signed in</span></label>
            <button className="button button-primary login-submit" type="submit">Sign in <ArrowRight size={16} /></button>
          </form>
          <div className="login-divider"><span>OR</span></div>
          <button className="button button-secondary login-sso" type="button">Continue with SSO</button>
          <p className="login-footnote">Demo interface only. Authentication is not connected yet.</p>
        </div>
        <div className="login-caption"><span className="login-caption-mark"><Activity size={15} /></span>One clear view of your software health.</div>
      </div>
      <div className="login-footer"><span>© 2025 DevNexus</span><span><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#support">Support</a></span></div>
    </div>
  )
}

export function ModulePlaceholder({ title }) {
  return <div className="page"><PageHeading title={title} /><ErrorState message="This section is unavailable in the current demo." /><EmptyState title="No live data connected" description="Connect the relevant backend endpoints to load workspace records." /></div>
}
