export const projects = [
  { id: 'atlas', name: 'Atlas platform', description: 'Core customer experience and account services.', initials: 'AP', color: 'violet', health: 92, status: 'Healthy', tasks: '24 / 32', bugs: 3, uptime: '99.98%', team: ['JD', 'MK', 'AL'] },
  { id: 'mobile', name: 'Mobile app', description: 'The next generation of our iOS and Android apps.', initials: 'MA', color: 'blue', health: 78, status: 'Review', tasks: '18 / 26', bugs: 7, uptime: '99.91%', team: ['MK', 'RS', 'TN'] },
  { id: 'billing', name: 'Billing service', description: 'Reliable subscriptions, invoices, and payments.', initials: 'BS', color: 'orange', health: 64, status: 'Degraded', tasks: '12 / 20', bugs: 11, uptime: '98.72%', team: ['AL', 'JD'] },
  { id: 'design', name: 'Design system', description: 'A shared component library for every product team.', initials: 'DS', color: 'green', health: 96, status: 'Healthy', tasks: '31 / 34', bugs: 1, uptime: '100%', team: ['RS', 'TN', 'JD'] },
]

export const tasks = [
  { title: 'Review account recovery flow', project: 'Atlas platform', assignee: 'Maya Kim', initials: 'MK', due: 'Today', priority: 'High', status: 'In progress' },
  { title: 'Add invoice preview endpoint', project: 'Billing service', assignee: 'Alex Lee', initials: 'AL', due: 'Today', priority: 'High', status: 'Open' },
  { title: 'Update onboarding illustrations', project: 'Mobile app', assignee: 'Riya Shah', initials: 'RS', due: 'Jun 22', priority: 'Medium', status: 'Review' },
  { title: 'Document shared button tokens', project: 'Design system', assignee: 'Tara Nguyen', initials: 'TN', due: 'Jun 24', priority: 'Low', status: 'Completed' },
  { title: 'Investigate session timeout', project: 'Atlas platform', assignee: 'Jordan Davis', initials: 'JD', due: 'Jun 25', priority: 'Medium', status: 'Open' },
]

export const bugs = [
  { id: 'BUG-284', title: 'Checkout returns a blank page after payment', project: 'Billing service', severity: 'Critical', status: 'Investigating', reporter: 'Maya Kim', time: '12 min ago', repro: 92 },
  { id: 'BUG-281', title: 'Avatar image is cropped on smaller screens', project: 'Mobile app', severity: 'Medium', status: 'Open', reporter: 'Riya Shah', time: '1 hr ago', repro: 76 },
  { id: 'BUG-279', title: 'Password reset link expires too early', project: 'Atlas platform', severity: 'High', status: 'In progress', reporter: 'Alex Lee', time: '3 hrs ago', repro: 88 },
  { id: 'BUG-274', title: 'Tooltip overlaps the primary navigation', project: 'Design system', severity: 'Low', status: 'Resolved', reporter: 'Tara Nguyen', time: 'Yesterday', repro: 54 },
]

export const endpoints = [
  { name: 'Authentication API', method: 'GET', path: 'api.acme.dev/v1/auth/health', status: 'Operational', uptime: '99.99%', response: '84 ms', checked: '30 sec ago' },
  { name: 'Billing API', method: 'GET', path: 'api.acme.dev/v1/billing/health', status: 'Degraded', uptime: '98.72%', response: '642 ms', checked: '1 min ago' },
  { name: 'Customer API', method: 'GET', path: 'api.acme.dev/v1/customers/health', status: 'Operational', uptime: '99.97%', response: '112 ms', checked: '1 min ago' },
  { name: 'Media service', method: 'GET', path: 'media.acme.dev/health', status: 'Operational', uptime: '99.94%', response: '186 ms', checked: '2 min ago' },
]

export const incidents = [
  { id: 'INC-042', title: 'Elevated latency on Billing API', project: 'Billing service', status: 'Investigating', severity: 'High', started: 'Today, 10:42 AM', duration: '28 min' },
  { id: 'INC-041', title: 'Intermittent customer API timeouts', project: 'Atlas platform', status: 'Monitoring', severity: 'Medium', started: 'Today, 8:16 AM', duration: '54 min' },
  { id: 'INC-039', title: 'Media service degraded in EU region', project: 'Mobile app', status: 'Resolved', severity: 'Low', started: 'Jun 18, 2:30 PM', duration: '16 min' },
]

export const activities = [
  { initials: 'MK', color: 'avatar-1', person: 'Maya Kim', action: 'resolved', target: 'BUG-274', context: 'in Design system', time: '12 minutes ago', marker: 'green' },
  { initials: 'AL', color: 'avatar-2', person: 'Alex Lee', action: 'created a task', target: '', context: 'in Billing service', time: '38 minutes ago', marker: 'blue' },
  { initials: 'JD', color: 'avatar-0', person: 'Jordan Davis', action: 'updated', target: 'the Atlas project roadmap', context: '', time: '1 hour ago', marker: 'violet' },
  { initials: 'RS', color: 'avatar-3', person: 'Riya Shah', action: 'reported', target: 'BUG-281', context: 'in Mobile app', time: '2 hours ago', marker: 'orange' },
]

export const healthHistory = [42, 48, 45, 54, 51, 60, 55, 66, 63, 70, 65, 77, 73, 82, 77, 88, 85, 94, 90, 98]
