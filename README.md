# DevNexus

DevNexus is a MERN project workspace prototype for organizing project delivery, capturing reproducible bug reports, monitoring HTTP endpoints, and reviewing current project health. The backend provides authenticated APIs backed by MongoDB; the React application connects to the project, task, bug, monitoring, and project health APIs. Admins can provision Developer and Tester accounts and assign Testers to projects through authenticated, role-restricted APIs.

## Problem statement

Project details, task progress, bug reproduction context, and service health are often spread across separate tools. DevNexus brings those workflows together in one workspace, with project ownership and role checks on the API and a reproducibility score that helps teams identify incomplete bug reports.

## Modules and implemented capabilities

### DevPulse — projects and tasks

- Project creation, listing, detail, update, and deletion use the authenticated project API. Admins see all projects; Developers see projects they own; Testers see projects explicitly assigned to them by an Admin.
- The Tasks page uses the authenticated Task API for listing, creation, and status updates, with loading, empty, and error states. Only Admins and Developers can create or update tasks.
- The Task API does not support assignees; the UI displays each task's creator.

### ReproFlow — bug reports

- Authenticated users can submit and view bug reports for projects they can access, including projects assigned to Testers.
- Admins and Developers can update reports.
- The backend calculates a ReproScore from report completeness and returns missing fields. ReproScore measures completeness; it does not prove that a bug is reproducible.
- The bug-report list and detail workflows use the API.

### APIWatch — endpoint monitoring and incidents

- Authenticated endpoint CRUD, manual checks, check history, latest check, and check statistics. Endpoint management is available to Admins and Developers.
- Scheduled checks run through `node-cron` after the MongoDB connection is established.
- Failed checks create or update one active incident per endpoint; a successful check recovers the active incident.
- Outbound URLs are restricted to HTTP(S) and default ports. The service validates DNS results and redirect destinations, pins the selected address for the request, limits time and response size, and stores sanitized check outcomes rather than response bodies.
- The monitoring and incident pages use the backend APIs.
- Endpoint registration, manual checking, and check history were verified in the running application. A Google Connectivity Check succeeded with HTTP 204. This does not mean every failure or incident scenario was live-tested.

### Project Intelligence — Health v1

- Current project scores combine task completion, unresolved bugs, and API availability.
- The role dashboards, project detail, and Analytics pages display current health results for projects the signed-in user can access. Health is recalculated from current records; no historical snapshots are stored.
- See [the formula documentation](backend/docs/project-health-scoring.md) for the response fields and exact rules.

## Architecture

DevNexus uses MongoDB and Mongoose for persistence, Express on Node.js for the REST API, and React with Vite for the browser application.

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
├── .code0/
│   └── tasks/                 # Code0-generated planning/task records
├── backend/
│   ├── docs/
│   │   └── project-health-scoring.md
│   ├── scripts/
│   │   └── bootstrapAdmin.js
│   ├── src/
│   │   ├── config/            # MongoDB and JWT configuration
│   │   ├── controllers/       # HTTP handlers
│   │   ├── middleware/        # Authentication and role checks
│   │   ├── models/            # Mongoose models
│   │   ├── routes/            # Express route definitions
│   │   ├── services/          # Health scoring and APIWatch
│   │   ├── utils/             # SSRF guard, incident state, ReproScore
│   │   └── validators/        # Request validation
│   ├── test/                  # Node.js built-in test runner tests
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/           # Authentication context
│   │   ├── data/              # Legacy sample fixtures
│   │   ├── pages/
│   │   └── services/          # Axios and API clients
│   ├── index.html
│   └── package.json
├── screenshots/
│   ├── api-monitoring.webp
│   ├── bug-reports.webp
│   ├── dashboard.webp
│   └── tasks.webp
└── README.md
```

There is no root-level package manifest. Install and run the backend and frontend from their respective directories.

## Prerequisites

- Node.js **20.19+ in the 20.x line, or 22.12+**, and npm. These ranges satisfy the installed Mongoose and Vite requirements.
- A MongoDB Atlas cluster, or another reachable MongoDB deployment.
- Git, if cloning the repository.

## MongoDB Atlas setup

1. Create an Atlas project and cluster.
2. Create a database user with only the permissions needed by this application.
3. In Atlas Network Access, allow the development machine's current IP address. Avoid broad public access unless you have a separately approved reason.
4. In Atlas, open the driver's connection instructions and copy the generated connection URI for local configuration. Replace its user, password, and database placeholders locally; do not paste credentials into this README or commit them.
5. Put that URI in the local backend `MONGODB_URI` value described below.
6. Confirm the cluster is reachable before starting the API. The monitoring scheduler starts only after the database connection succeeds.

## Environment configuration

### Backend

The only checked-in environment template is [backend/.env.example](backend/.env.example). From the repository root, copy it to a local `backend/.env` file and fill in the values on your machine:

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

Keep the local `.env` private and uncommitted. Do not copy real values into documentation, screenshots, issue reports, or logs.

### Bootstrap the first Admin

After configuring `backend/.env` with a reachable `MONGODB_URI`, run this once from the backend directory:

```powershell
npm run bootstrap:admin
```

The CLI interactively asks for the Admin name and email, then prompts twice for a password without echoing it. It always assigns the database role `Admin` and refuses to create an account if an Admin already exists. It does not display environment values or passwords. Public registration continues to create Developer accounts only.

After the first Admin is available, subsequent accounts can be provisioned by an authenticated Admin through `POST /api/auth/users` with a selected `Admin`, `Developer`, or `Tester` role. That route is protected by the existing Admin authorization middleware; public registration cannot assign roles.

### Frontend

There is no frontend `.env.example` or frontend environment-variable configuration at present. The Axios client in [frontend/src/services/api.js](frontend/src/services/api.js) currently targets `http://localhost:5000/api`. For local development, run the API on that address and allow the Vite origin in `CLIENT_URL`. A different deployment/API address is not configurable through a frontend environment file in the current code.

## Installation and local development

Start the backend in one terminal after configuring the local environment and confirming MongoDB is available:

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

The backend listens on port `5000` by default; Vite's development server is normally available at `http://localhost:5173`. The configured `CLIENT_URL` must match the browser origin. The production frontend build can be generated with `npm run build` from `frontend`.

## Role-based assessment demo

Use the existing bootstrapped Admin account; do not create or promote users directly in MongoDB.

1. Sign in as Admin and open **Users**. Create one Developer and one Tester account using unique emails and passwords shared with the demo participants through a private channel.
2. Sign out. Sign in as the Developer and create a project. Add tasks and, optionally, monitored endpoints using real project data.
3. Sign out and sign back in as Admin. On **Projects**, select **Manage project access** on the Developer's project card. Select the Tester account and save. Clear its selection and save to remove project access.
4. Sign out and sign in as the Tester. Confirm the assigned project appears, submit a bug report, and review its status and ReproScore.
5. Confirm the Tester navigation does not include Tasks, API monitoring, Incidents, or Users. Directly opening role-restricted frontend routes redirects to the Tester dashboard; backend write permissions are enforced independently.
6. Sign out and sign in as Developer to confirm the Developer dashboard and owned-project task view. Sign in as Admin to confirm workspace totals, user/role counts, project health, bugs, incidents, and monitors.

No sample account credentials or seed users are included. The backend tests mock model operations and do not create or alter real MongoDB accounts.

## API reference

All API routes are under `/api`. Responses are JSON. Except for the health probe and authentication registration/login, routes require a valid JWT in the request header:

```http
Authorization: Bearer <JWT>
```

### Health and authentication

| Method | Path | Authentication |
| --- | --- | --- |
| `GET` | `/api/health` | Public liveness response |
| `POST` | `/api/auth/register` | Public; creates Developer accounts only |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/auth/me` | Bearer JWT |
| `GET` | `/api/auth/users` | Admin Bearer JWT; paginated user list and workspace role counts |
| `POST` | `/api/auth/users` | Admin Bearer JWT; provisions an Admin, Developer, or Tester account |

Public registration does not accept a role field and always creates a Developer. The first Admin is created through the one-time interactive backend CLI; subsequent account provisioning and user listing require an authenticated Admin. The user-list API returns only name, email, role, and creation time, and never returns password hashes.

Authentication attempts and failed API requests are rate-limited by client IP; authenticated API requests are limited to 100 per user per 15-minute window.

### Projects and health

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/api/projects` | Authenticated; Admin sees all, Developers see owned, Testers see owned or assigned |
| `POST` | `/api/projects` | Admin or Developer; new project owner is the signed-in user |
| `GET` | `/api/projects/health` | Authenticated; project access rules apply |
| `GET` | `/api/projects/:projectId/health` | Authenticated; project access rules apply |
| `GET` | `/api/projects/:projectId` | Authenticated; project access rules apply |
| `PATCH` | `/api/projects/:projectId` | Admin or Developer; project access rules apply |
| `DELETE` | `/api/projects/:projectId` | Admin or Developer; project access rules apply |
| `PUT` | `/api/projects/:projectId/testers` | Admin only; assigns existing Tester accounts to a project |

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
- Developers can access projects they own. Testers can access projects they own or that an Admin explicitly assigned to them.
- Admins and Developers can create or modify projects, tasks, and monitors, and can update incidents, subject to project/endpoint ownership checks. Testers can read tasks and project health for assigned projects, submit bug reports, and cannot manage projects, tasks, monitors, or incidents.
- Any authenticated role can create a bug report in an accessible project; only Admins and Developers can update bug reports.
- Project ownership and user identity are derived from the authenticated request, not trusted from client-supplied ownership fields.
- Project Tester membership changes require an Admin and a list of existing accounts whose database role is `Tester`.

## Health v1 scoring

Health v1 uses the weights and rules implemented by the backend:

| Component | Weight | Calculation | Missing-data behavior |
| --- | ---: | --- | --- |
| Tasks | 40% | `completed tasks / all tasks * 100` | Missing if the project has no tasks. Only `Completed` tasks count as complete. |
| Bugs | 35% | `max(0, 100 - unresolved bug penalties)` | Always available; zero bug records yields 100. |
| API availability | 25% | Calculate successful-check percentage per active endpoint, then average measured endpoints equally | Missing if no active monitors or no qualifying checks in the trailing 30 days. |

Unresolved bugs are in `Open` or `In Progress` status; `Resolved` and `Closed` bugs are excluded. Penalties apply per unresolved bug:

| Severity | Penalty |
| --- | ---: |
| Critical | 25 points |
| High | 10 points |
| Medium | 4 points |
| Low | 1 point |

The overall score is the weighted mean of available components, normalized by the weights of those available components, then rounded to the nearest integer:

```text
sum(component score * component weight)
---------------------------------------
sum(available component weights)
```

Coverage is the sum of available component weights. Below 60% coverage, the status is `insufficient_data` and `overallScore` is `null`. At 60% or higher, the status is `partial` unless all components are available, in which case it is `complete`. An unavailable component has a `null` score. The API also returns `formulaVersion`, component sample counts, and other relevant counts.

The API availability window is the inclusive trailing 30 days at calculation time. Only active, non-deleted endpoints are considered. Active endpoints with no checks are excluded from the endpoint average and reflected in endpoint counts.

## Tests and quality checks

### Backend

The backend uses Node.js's built-in test runner. Run the suite from the backend directory:

```powershell
Set-Location backend
npm test
```

The suite covers authentication and token-role checks, protected account provisioning and listing, project Tester membership, Task API validation and authorization, ReproScore, Health v1 calculations and access, and APIWatch security and incident-state behavior. These are unit/controller-level tests with mocked model operations; they do not verify a live MongoDB Atlas deployment or real outbound endpoint monitoring.

### Frontend

Run these scripts from `frontend`:

```powershell
npm test
npm run lint
npm run build
```

Frontend tests use Node's built-in test runner and cover role-scoped bug summaries and real task completion/due-date metrics. There are no React component/browser automation tests configured.

## Known limitations and unverified integration

- The Task API has no assignee field; the frontend displays task creators instead of assignments.
- There is no activity-feed API, so the dashboards do not display fabricated activity rows.
- Analytics and project health show current API-backed records only; there are no historical health snapshots, time-series trends, or incident-free streak data.
- Password recovery is not implemented; users must contact an Admin for account assistance.
- The frontend API base URL is hard-coded to localhost; no frontend `.env.example` is present. For local assessment use, the API must run at `http://localhost:5000`; a different deployment requires updating the frontend API configuration.
- Public registration creates Developer accounts only. Tester and additional privileged accounts must be provisioned by an authenticated Admin; the first Admin uses the one-time bootstrap CLI.
- Backend tests do not connect to Atlas or make real outbound monitoring requests. Live deployment, Atlas configuration, and production CORS settings must be verified separately.


## Screenshots

### Admin Dashboard

![Admin Dashboard](screenshots/admin-dashboard.png)

*Workspace-wide project overview, project health, users, bugs, incidents, and API monitors.*

### Developer Dashboard

![Developer Dashboard](screenshots/developer-dashboard.png)

*Developer project overview, task completion, unresolved bugs, and project health.*

### Tester Dashboard

![Tester Dashboard](screenshots/tester-dashboard.png)

*Tester quality dashboard, accessible projects, submitted bug reports, and ReproScore.*

### Projects and Tasks

![Projects and Tasks](screenshots/tasks.webp)

*Project and task management workflows.*

### Bug Reports — ReproFlow

![Bug Reports](screenshots/bug-reports.webp)

*Bug triage with severity, ReproScore, reporter, status, and project context.*

### API Monitoring — APIWatch

![API Monitoring](screenshots/api-monitoring.webp)

*Monitored endpoints, response status, and recent availability checks.*

### Dashboard Overview

![Dashboard Overview](screenshots/dashboard.webp)

*Project health and operational overview.*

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

### Code0 — planning and task organization

Code0 was used to create and organize project plans and development tasks. The repository contains eight Code0-generated task records under `.code0/tasks/`, and the local Code0 plans directory contains six original plan files.

The recorded Code0 planning activities include:

1. **Frontend dashboard planning:** Organized the responsive dashboard, module navigation, reusable components, and frontend structure.
2. **Backend authentication planning:** Defined the User model, password protection, JWT configuration, authentication middleware, role authorization, and request validation.
3. **Frontend authentication integration planning:** Organized protected routes, authenticated user information, logout, and login redirects.
4. **Registration workflow planning:** Defined registration form behavior, validation, safe feedback, and manual login after registration.
5. **Projects module planning:** Organized authenticated project CRUD operations, ownership rules, pagination, and frontend API integration.
6. **ReproFlow planning:** Organized backend bug-report APIs, validation, ReproScore integration, and frontend workflows.
7. **APIWatch planning:** Organized endpoint monitoring, incident management, scheduled checks, and frontend integration.
8. **APIWatch security planning:** Documented SSRF protection, DNS validation, redirect checks, request limits, incident lifecycle, and safe persistence.

These records demonstrate Code0-assisted planning and task organization. They do not claim that Code0 generated the submitted application source code.

### GitHub Copilot Agent

GitHub Copilot Agent was used separately to assist with frontend integration, connecting UI components to backend APIs, and documentation improvements.

### Developer involvement

I configured the development environment, set up MongoDB Atlas, integrated and tested application workflows, reviewed generated code, resolved issues, ran backend and frontend tests, and verified frontend linting and production builds.

### Verification

- Backend tests: 49 passed.
- Frontend tests: 3 passed.
- Frontend lint: passed.
- Frontend production build: passed.
- Admin, Developer, and Tester workflows: manually verified.

AI-generated suggestions were reviewed and tested as part of the development process. I take responsibility for understanding and explaining the submitted implementation.