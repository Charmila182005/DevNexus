import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Activity,
  AlertTriangle,
  Boxes,
  Bug,
  Command,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'

const navigationByRole = {
  Admin: [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard },
    { label: 'Projects', to: '/projects', icon: Boxes },
    { label: 'Users', to: '/users', icon: Users },
    { label: 'Tasks', to: '/tasks', icon: ListTodo },
    { label: 'Bug reports', to: '/bugs', icon: Bug },
    { label: 'API monitoring', to: '/monitoring', icon: Activity },
    { label: 'Incidents', to: '/incidents', icon: AlertTriangle },
    { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  ],
  Developer: [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard },
    { label: 'Projects', to: '/projects', icon: Boxes },
    { label: 'Tasks', to: '/tasks', icon: ListTodo },
    { label: 'Bug reports', to: '/bugs', icon: Bug },
    { label: 'API monitoring', to: '/monitoring', icon: Activity },
    { label: 'Incidents', to: '/incidents', icon: AlertTriangle },
    { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  ],
  Tester: [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard },
    { label: 'Projects', to: '/projects', icon: Boxes },
    { label: 'Bug reports', to: '/bugs', icon: Bug },
    { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  ],
}

const defaultNavigation = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'Projects', to: '/projects', icon: Boxes },
  { label: 'Bug reports', to: '/bugs', icon: Bug },
]

const pageTitles = {
  '/': 'Dashboard',
  '/projects': 'Projects',
  '/users': 'Users',
  '/tasks': 'Tasks',
  '/bugs': 'Bug reports',
  '/monitoring': 'API monitoring',
  '/incidents': 'Incidents',
  '/analytics': 'Analytics',
}

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const navigation = navigationByRole[user?.role] || defaultNavigation
  const projectDetail = location.pathname.startsWith('/projects/')
  const monitorDetail = location.pathname.startsWith('/monitoring/')
  const incidentDetail = location.pathname.startsWith('/incidents/')
  const title = projectDetail
    ? 'Project overview'
    : monitorDetail
      ? 'Endpoint details'
      : incidentDetail
        ? 'Incident details'
        : pageTitles[location.pathname] || 'Dashboard'
  const userName = user?.name || 'User'
  const userRole = user?.role || ''
  const initials = userName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || '?'

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      {menuOpen && <button className="sidebar-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <NavLink className="brand" to="/" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark"><Command size={19} strokeWidth={2.5} /></span>
          <span>dev<span className="brand-light">nexus</span></span>
        </NavLink>

        <div className="workspace-picker">
          <div className="workspace-icon">D</div>
          <div className="workspace-copy"><strong>DevNexus</strong><span>Authenticated workspace</span></div>
        </div>

        <p className="nav-caption">WORKSPACE</p>
        <nav className="primary-nav" aria-label="Main navigation">
          {navigation.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link ${isActive || (projectDetail && to === '/projects') ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-bottom">
          <div className="profile-card">
            <div className="avatar avatar-purple" aria-hidden="true">{initials}</div>
            <div className="profile-copy"><strong>{userName}</strong><span>{userRole}</span></div>
            <button
              className="icon-button profile-menu"
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="breadcrumb-separator">/</span><strong>{title}</strong></div>
          <div className="topbar-actions">
            <div className="avatar avatar-photo" aria-label={userName}>{initials}</div>
          </div>
        </header>
        <main className="main-content"><Outlet /></main>
        <footer className="app-footer"><span>DevNexus <span className="footer-dot">·</span> Live workspace data</span><span>Built for teams that ship with confidence</span></footer>
      </div>
      {menuOpen && <button className="icon-button sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={20} /></button>}
    </div>
  )
}

export default AppShell
