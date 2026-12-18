# DevNexus

DevNexus is a MERN project workspace prototype for organizing project delivery,
capturing reproducible bug reports, monitoring HTTP endpoints, and reviewing
current project health. The backend provides authenticated APIs backed by
MongoDB; the React application connects to the project, task, bug, monitoring,
and project health APIs while clearly marking sections that still use sample
or unavailable data.

## Problem statement

Project details, task progress, bug reproduction context, and service health are
often spread across separate tools. DevNexus brings those workflows together in
one workspace, with project ownership and role checks on the API and a
reproducibility score that helps teams identify incomplete bug reports.

## Modules and implemented capabilities

### DevPulse — projects and tasks

- Project creation, listing, detail, update, and deletion use the authenticated
  project API.
- Projects are owned by the authenticated user; non-Admins can access only
  projects they own.
- The Tasks page uses the authenticated Task API for listing, creation, and
  status updates, with loading, empty, and error states.
- Task creation and status updates were manually verified in the running
  application and persisted after a browser refresh.
- The Task API does not support assignees; the UI displays each task's creator.

### ReproFlow — bug reports

- Authenticated users can submit and view project-scoped bug reports.
- Admins and Developers can update reports.
- The backend calculates a ReproScore from report completeness and returns
  missing fields. ReproScore measures completeness; it does not prove that a
  bug is reproducible.
- The bug-report list and detail workflows use the API.

### APIWatch — endpoint monitoring and incidents

- Authenticated endpoint CRUD, manual checks, check history, latest check, and
  check statistics.
- Scheduled checks run through `node-cron` after the MongoDB connection is
  established.
- Failed checks create or update one active incident per endpoint; a successful
  check recovers the active incident.
- Outbound URLs are restricted to HTTP(S) and default ports. The service
  validates DNS results and redirect destinations, pins the selected address
  for the request, limits time and response size, and stores sanitized check
  outcomes rather than response bodies.
- The monitoring and incident pages use the backend APIs.
- Endpoint registration, manual checking, and check history were verified in
  the running application. A Google Connectivity Check succeeded with HTTP
  204. This does not mean every failure or incident scenario was live-tested.

### Project Intelligence — Health v1

- Current project scores combine task completion, unresolved bugs, and API
  availability.
- The dashboard, project detail, and Analytics pages display current health
  results. Health is recalculated from current records; no health history or
  historical trend snapshots are stored.
- The live integration was verified in the running application with tasks, an
  unresolved bug, and a successful API check contributing to project health.
- See [the formula documentation](backend/docs/project-health-scoring.md) for
  the response fields and exact rules.

## Architecture

DevNexus uses MongoDB and Mongoose for persistence, Express on Node.js for the
REST API, and React with Vite for the browser application.

```mermaid
flowchart LR
  Browser["React + Vite frontend"]
  Axios["Axios API client"]
  Express["Express REST API (/api)"]
  Auth["JWT authentication and role checks"]
  Routes["Routes, validators, controllers"]
  Services["Project Health and APIWatch services"]
  Mongo[("MongoDB / MongoDB Atlas")]
  Cron["node-cron scheduler"]
  Targets["Configured HTTP(S) endpoints"]

  Browser --> Axios
  Axios -->|"JSON; Bearer token when signed in"| Express
  Express --> Auth
  Auth --> Routes
  Routes --> Services
  Services <--> Mongo
  Cron --> Services
  Services -->|"Validated outbound checks"| Targets
  Targets --> Services
```

## Repository structure

```text
DevNexus/
├── backend/
│   ├── docs/
│   │   └── project-health-scoring.md
│   ├── src/
│   │   ├── config/          # MongoDB and JWT configuration
│   │   ├── controllers/    # HTTP handlers
│   │   ├── middleware/     # Authentication and role checks
│   │   ├── models/         # Mongoose models
│   │   ├── routes/         # Express route definitions
│   │   ├── services/       # Health scoring and APIWatch
│   │   ├── utils/          # SSRF guard, incident state, ReproScore
│   │   └── validators/     # Request validation
│   ├── test/               # Node.js built-in test runner tests
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/        # Authentication context
│   │   ├── data/           # Remaining sample data
│   │   ├── pages/
│   │   └── services/        # Axios and API clients
│   ├── index.html
│   └── package.json
├── .gitignore
└── README.md
```

There is no root-level package manifest. Install and run the backend and
frontend from their respective directories.

## Prerequisites

- Node.js **20.19+ in the 20.x line, or 22.12+**, and npm. These ranges
  satisfy the installed Mongoose and Vite requirements.
- A MongoDB Atlas cluster, or another reachable MongoDB deployment.
- Git, if cloning the repository.

## MongoDB Atlas setup

1. Create an Atlas project and cluster.
2. Create a database user with only the permissions needed by this application.
3. In Atlas Network Access, allow the development machine's current IP address.
   Avoid broad public access unless you have a separately approved reason.
4. In Atlas, open the driver's connection instructions and copy the generated
   connection URI for local configuration. Replace its user, password, and
   database placeholders locally; do not paste credentials into this README or
   commit them.
5. Put that URI in the local backend `MONGODB_URI` value described below.
6. Confirm the cluster is reachable before starting the API. The monitoring
   scheduler starts only after the database connection succeeds.

## Environment configuration

### Backend

The only checked-in environment template is
[backend/.env.example](backend/.env.example). From the repository root, copy it
to a local `backend/.env` file and fill in the values on your machine:

```powershell
Copy-Item backend\.env.example backend\.env
```

Configure these variables using the template as the source:

| Variable | Purpose |
| --- | --- |
| `PORT` | API port; the template uses `5000`. |
| `NODE_ENV` | Runtime environment; the template uses `development`. |
| `MONGODB_URI` | MongoDB Atlas or other MongoDB connection URI. |
| `JWT_SECRET` | Unique random secret of at least 32 bytes. Replace the template placeholder. |
| `JWT_EXPIRES_IN` | JWT lifetime; the template uses `1h`. |
| `CLIENT_URL` | Allowed frontend HTTP(S) origin(s), without paths; the template uses `http://localhost:5173`. Comma-separated origins are supported. |

Keep the local `.env` private and uncommitted. Do not copy real values into
documentation, screenshots, issue reports, or logs.

### Frontend

There is no frontend `.env.example` or frontend environment-variable
configuration at present. The Axios client in
[frontend/src/services/api.js](frontend/src/services/api.js) currently targets
`http://localhost:5000/api`. For local development, run the API on that address
and allow the Vite origin in `CLIENT_URL`. A different deployment/API address
is not configurable through a frontend environment file in the current code.

## Installation and local development

Start the backend in one terminal after configuring the local environment and
confirming MongoDB is available:

```powershell
Set-Location backend
npm install
npm run dev
```

Start the frontend in a second terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

The backend listens on port `5000` by default; Vite's development server is
normally available at `http://localhost:5173`. The configured `CLIENT_URL`
must match the browser origin. The production frontend build can be generated
with `npm run build` from `frontend`.

## API reference

All API routes are under `/api`. Responses are JSON. Except for the health
probe and authentication registration/login, routes require a valid JWT in
the request header:

```http
Authorization: Bearer <JWT>
```

### Health and authentication

| Method | Path | Authentication |
| --- | --- | --- |
| `GET` | `/api/health` | Public liveness response |
| `POST` | `/api/auth/register` | Public; registration allows Developer or Tester roles |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/auth/me` | Bearer JWT |

Registration defaults to Developer when no role is supplied. Public
registration cannot create an Admin account. Authentication attempts are
rate-limited.

### Projects and health

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/api/projects` | Authenticated; Admin sees all, others see owned projects |
| `POST` | `/api/projects` | Admin or Developer; new project owner is the signed-in user |
| `GET` | `/api/projects/health` | Authenticated; project access rules apply |
| `GET` | `/api/projects/:projectId/health` | Authenticated; project access rules apply |
| `GET` | `/api/projects/:projectId` | Authenticated; project access rules apply |
| `PATCH` | `/api/projects/:projectId` | Admin or Developer; project access rules apply |
| `DELETE` | `/api/projects/:projectId` | Admin or Developer; project access rules apply |

### Tasks

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/api/tasks` | Authenticated; results are scoped to accessible projects |
| `POST` | `/api/tasks` | Admin or Developer; project must be accessible |
| `PATCH` | `/api/tasks/:taskId/status` | Admin or Developer; task must belong to an accessible project |

### ReproFlow bug reports

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/api/bugs` | Authenticated; results are scoped to accessible projects |
| `POST` | `/api/bugs` | Any authenticated role; project must be accessible |
| `GET` | `/api/bugs/:bugId` | Authenticated; bug must belong to an accessible project |
| `PATCH` | `/api/bugs/:bugId` | Admin or Developer; bug must belong to an accessible project |

### APIWatch monitors and incidents

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/api/monitors` | Authenticated; Admin sees all, others see owned endpoints |
| `POST` | `/api/monitors` | Admin or Developer; project must be accessible |
| `GET` | `/api/monitors/:monitorId` | Authenticated; endpoint must be accessible |
| `PUT` | `/api/monitors/:monitorId` | Admin or Developer; endpoint must be accessible |
| `DELETE` | `/api/monitors/:monitorId` | Admin or Developer; endpoint must be accessible |
| `POST` | `/api/monitors/:monitorId/check` | Admin or Developer; subject to the manual-check cooldown |
| `GET` | `/api/monitors/:monitorId/checks` | Authenticated; endpoint must be accessible |
| `GET` | `/api/monitors/:monitorId/stats` | Authenticated; endpoint must be accessible |
| `GET` | `/api/monitors/:monitorId/latest` | Authenticated; endpoint must be accessible |
| `GET` | `/api/incidents` | Authenticated; Admin sees all, others see owned incidents |
| `GET` | `/api/incidents/:incidentId` | Authenticated; incident must be accessible |
| `PUT` | `/api/incidents/:incidentId` | Admin or Developer; incident must be accessible |
| `POST` | `/api/incidents/:incidentId/acknowledge` | Admin or Developer; incident must be accessible |
| `POST` | `/api/incidents/:incidentId/resolve` | Admin or Developer; incident must be accessible |

### Role and ownership summary

The supported roles are `Admin`, `Developer`, and `Tester`.

- Admins can access all projects and their scoped data.
- Developers and Testers can access only projects they own.
- Admins and Developers can create or modify projects, tasks, and monitors,
  and can update incidents, subject to project/endpoint ownership checks.
  Testers are read-only for tasks, monitors, and incidents.
- Any authenticated role can create a bug report in an accessible project;
  only Admins and Developers can update bug reports.
- Project ownership and user identity are derived from the authenticated
  request, not trusted from client-supplied ownership fields.

## Health v1 scoring

Health v1 uses the weights and rules implemented by the backend:

| Component | Weight | Calculation | Missing-data behavior |
| --- | ---: | --- | --- |
| Tasks | 40% | `completed tasks / all tasks * 100` | Missing if the project has no tasks. Only `Completed` tasks count as complete. |
| Bugs | 35% | `max(0, 100 - unresolved bug penalties)` | Always available; zero bug records yields 100. |
| API availability | 25% | Calculate successful-check percentage per active endpoint, then average measured endpoints equally | Missing if no active monitors or no qualifying checks in the trailing 30 days. |

Unresolved bugs are in `Open` or `In Progress` status; `Resolved` and `Closed`
bugs are excluded. Penalties apply per unresolved bug:

| Severity | Penalty |
| --- | ---: |
| Critical | 25 points |
| High | 10 points |
| Medium | 4 points |
| Low | 1 point |

The overall score is the weighted mean of available components, normalized by
the weights of those available components, then rounded to the nearest integer:

```text
sum(component score * component weight)
---------------------------------------
sum(available component weights)
```

Coverage is the sum of available component weights. Below 60% coverage, the
status is `insufficient_data` and `overallScore` is `null`. At 60% or higher,
the status is `partial` unless all components are available, in which case it
is `complete`. An unavailable component has a `null` score. The API also
returns `formulaVersion`, component sample counts, and other relevant counts.

The API availability window is the inclusive trailing 30 days at calculation
time. Only active, non-deleted endpoints are considered. Active endpoints with
no checks are excluded from the endpoint average and reflected in endpoint
counts.

## Tests and quality checks

### Backend

The backend uses Node.js's built-in test runner. There is no `test` script in
`backend/package.json`; run the suite from the backend directory:

```powershell
Set-Location backend
node --test
```

The suite covers ReproScore, Task API validation and ownership/role behavior,
Health v1 calculations and access, and APIWatch security and incident-state
behavior. The repository test run completed with **26 passed, 0 failed**.
These are unit/controller-level tests with mocked model operations; they do
not verify a live MongoDB Atlas deployment or real outbound endpoint monitoring.

### Frontend

Run these scripts from `frontend`:

```powershell
npm run lint
npm run build
```

Both frontend checks passed.
The frontend package does not define a test script or include a configured
frontend test runner.

## Known limitations and unverified integration

- The Task API has no assignee field; the frontend displays task creators
  instead of assignments.
- There is no activity-feed API. The dashboard labels Recent Activity as
  unconnected and does not display fabricated activity rows.
- The dashboard's endpoint preview is not connected; live monitor records and
  latest checks are available from the APIWatch page.
- Analytics still contains sample delivery and incident metrics; its page
  marks those metrics as sample data. Project health is current-only and has no
  historical snapshots.
- The application shell still has fixed demo-workspace branding and a static
  incident navigation badge; those elements are not backend-derived.
- The frontend API base URL is hard-coded to localhost; no frontend
  `.env.example` is present.
- Public registration supports Developer and Tester only. No Admin bootstrap,
  seed, or user-administration flow is documented in the repository.
- Backend tests do not connect to Atlas or make real outbound monitoring
  requests. Live deployment, Atlas configuration, and production CORS settings
  must be verified separately.
- The test suite has no dedicated login/registration integration tests;
  role middleware is exercised by the Task API tests.

## Screenshots

### Dashboard

![Dashboard](screenshots/dashboard.webp)

*Project health, completed tasks, unresolved bugs, and API availability overview.*

### Tasks

![Tasks](screenshots/tasks.webp)

*Task tracking with project, creator, due date, priority, and status fields.*

### Bug Reports

![Bug Reports](screenshots/bug-reports.webp)

*Bug triage with severity, ReproScore, reporter, status, and project context.*

### API Monitoring

![API Monitoring](screenshots/api-monitoring.webp)

*Monitored endpoints, response status, and recent availability checks.*

## AI-assisted development

AI tools were used as development assistants during the planning, implementation, debugging, and documentation process.

- **Code0:** Used for project planning and task organization. The project structure and development tasks were planned with Code0.
- **GitHub Copilot Agent:** Used to assist with frontend integration, connecting UI components to backend APIs, and documentation improvements.
- **Developer involvement:** I configured the development environment, set up MongoDB Atlas, integrated and tested application workflows, reviewed generated code, resolved issues, ran backend tests, and verified frontend linting and production builds.
- **Verification:** The backend test suite completed with 26 passing tests. Frontend linting and production builds also passed.

AI-generated suggestions were reviewed and tested as part of the development process. I take responsibility for understanding and explaining the submitted implementation.
