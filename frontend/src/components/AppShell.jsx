import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  Bug,
  ChevronDown,
  CircleHelp,
  Command,
  LayoutDashboard,
  ListTodo,
  Menu,
  Search,
  Settings,
  X,
} from 'lucide-react'

const navigation = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'Projects', to: '/projects', icon: Boxes },
  { label: 'Tasks', to: '/tasks', icon: ListTodo },
  { label: 'Bug reports', to: '/bugs', icon: Bug },
  { label: 'API monitoring', to: '/monitoring', icon: Activity },
  { label: 'Incidents', to: '/incidents', icon: AlertTriangle },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
]

const pageTitles = {
  '/': 'Dashboard',
  '/projects': 'Projects',
  '/tasks': 'Tasks',
  '/bugs': 'Bug reports',
  '/monitoring': 'API monitoring',
  '/incidents': 'Incidents',
  '/analytics': 'Analytics',
}

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const projectDetail = location.pathname.startsWith('/projects/')
  const title = projectDetail ? 'Project overview' : pageTitles[location.pathname] || 'Dashboard'

  return (
    <div className="app-shell">
      {menuOpen && <button className="sidebar-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <NavLink className="brand" to="/" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark"><Command size={19} strokeWidth={2.5} /></span>
          <span>dev<span className="brand-light">nexus</span></span>
        </NavLink>

        <div className="workspace-picker">
          <div className="workspace-icon">A</div>
          <div className="workspace-copy"><strong>Acme Studio</strong><span>Free workspace</span></div>
          <ChevronDown size={15} className="muted-icon" />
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
              {label === 'Incidents' && <span className="nav-count">2</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-bottom">
          <NavLink className="nav-link" to="/analytics"><CircleHelp size={17} /><span>Help center</span></NavLink>
          <button className="nav-link"><Settings size={17} /><span>Settings</span></button>
          <div className="profile-card">
            <div className="avatar avatar-purple">JD</div>
            <div className="profile-copy"><strong>Jordan Davis</strong><span>Admin</span></div>
            <button className="icon-button profile-menu" aria-label="Profile options"><ChevronDown size={15} /></button>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="breadcrumb-separator">/</span><strong>{title}</strong></div>
          <div className="topbar-actions">
            <span className="demo-pill"><span />Demo workspace</span>
            <button className="search-trigger" aria-label="Search"><Search size={16} /><span>Search</span><kbd>⌘ K</kbd></button>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <div className="avatar avatar-photo" aria-label="Jordan Davis">JD</div>
          </div>
        </header>
        <main className="main-content"><Outlet /></main>
        <footer className="app-footer"><span>DevNexus <span className="footer-dot">·</span> Demo data for preview</span><span>Built for teams that ship with confidence</span></footer>
      </div>
      {menuOpen && <button className="icon-button sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={20} /></button>}
    </div>
  )
}

export default AppShell
