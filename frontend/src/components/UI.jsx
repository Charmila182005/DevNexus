import { ArrowDownRight, ArrowUpRight, MoreHorizontal } from 'lucide-react'

export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  )
}

export function SectionHeading({ title, action, detail }) {
  return (
    <div className="section-heading">
      <div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>
      {action}
    </div>
  )
}

export function Panel({ title, subtitle, action, className = '', children }) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <div className="panel-heading">
          <div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function StatCard({ label, value, change, note, icon: Icon, tone = 'blue', trend = 'up' }) {
  const TrendIcon = trend === 'down' ? ArrowDownRight : ArrowUpRight
  return (
    <article className="stat-card">
      <div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}><Icon size={17} /></span></div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">
        {change && <span className={`stat-change ${trend}`}><TrendIcon size={13} />{change}</span>}
        <span>{note}</span>
      </div>
    </article>
  )
}

const toneByStatus = {
  Healthy: 'green',
  Active: 'green',
  Completed: 'green',
  Resolved: 'green',
  Operational: 'green',
  'In progress': 'blue',
  Investigating: 'blue',
  Open: 'amber',
  Review: 'amber',
  Degraded: 'amber',
  Critical: 'red',
  Blocked: 'red',
  Down: 'red',
  Low: 'slate',
  Medium: 'blue',
  High: 'amber',
}

export function Badge({ children, tone }) {
  const color = tone || toneByStatus[children] || 'slate'
  return <span className={`badge badge-${color}`}><span className="badge-dot" />{children}</span>
}

export function DataTable({ columns, children, emptyMessage = 'No records to show.' }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : Boolean(children)
  return (
    <div className="table-scroll">
      {hasRows ? (
        <table className="data-table">
          <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
          <tbody>{children}</tbody>
        </table>
      ) : <EmptyState title="Nothing here yet" description={emptyMessage} />}
    </div>
  )
}

export function EmptyState({ title, description }) {
  return <div className="empty-state"><div className="empty-state-mark"><MoreHorizontal size={19} /></div><strong>{title}</strong><p>{description}</p></div>
}

export function LoadingState({ label = 'Loading data…' }) {
  return <div className="inline-state" role="status"><span className="loading-spinner" />{label}</div>
}

export function ErrorState({ message = 'We could not load this information. Please try again.' }) {
  return <div className="error-state" role="alert">{message}</div>
}

export function DemoNotice({ children = 'Sample data shown for preview. Live project data will appear when backend endpoints are available.' }) {
  return <div className="demo-notice"><span className="demo-notice-dot" />{children}</div>
}

export function AvatarStack({ names }) {
  return <div className="avatar-stack" aria-label={`Team members: ${names.join(', ')}`}>{names.map((name, index) => <span className={`avatar avatar-${index % 4}`} key={name}>{name}</span>)}</div>
}
