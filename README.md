# DevNexus — MERN Project Workspace

**An integrated workspace for project management, bug reporting, API monitoring, and project health intelligence.**

DevNexus is a full-stack MERN application designed to bring important software project workflows into one place. It combines project and task management, structured bug reporting, HTTP endpoint monitoring, incident tracking, and project health insights.

Instead of treating project progress, software defects, and service availability as completely separate activities, DevNexus connects them through a shared project workspace. Users can manage projects, track tasks, report bugs with useful reproduction information, monitor configured endpoints, and review project health based on available operational data.

The application supports three roles: **Admin, Developer, and Tester**. Each role has different permissions, and project access is enforced through the backend APIs.

---

## Table of contents

1. [Project overview](#1-project-overview)
2. [Problem statement](#2-problem-statement)
3. [Proposed solution](#3-proposed-solution)
4. [Project objectives](#4-project-objectives)
5. [User roles and permissions](#5-user-roles-and-permissions)
6. [Modules and features](#6-modules-and-features)
7. [How the modules work together](#7-how-the-modules-work-together)
8. [Technology stack](#8-technology-stack)
9. [System architecture](#9-system-architecture)
10. [Application workflows](#10-application-workflows)
11. [Project health calculation](#11-project-health-calculation)
12. [ReproScore calculation concept](#12-reproscore-calculation-concept)
13. [Backend API reference](#13-backend-api-reference)
14. [Security and validation](#14-security-and-validation)
15. [Database and persistence](#15-database-and-persistence)
16. [Project structure](#16-project-structure)
17. [Installation and setup](#17-installation-and-setup)
18. [Running the application](#18-running-the-application)
19. [Testing and verification](#19-testing-and-verification)
20. [Screenshots](#20-screenshots)
21. [AI-assisted development](#21-ai-assisted-development)
22. [Known limitations and future improvements](#22-known-limitations-and-future-improvements)

---

## 1. Project overview

Software development involves several connected activities:

- Creating and organizing projects.
- Breaking work into manageable tasks.
- Reporting and resolving software defects.
- Checking whether important services and APIs are available.
- Understanding the current condition of a project.

DevNexus brings these activities into one application.

The system has four main functional modules:

| Module | Purpose |
| --- | --- |
| **DevPulse** | Project and task management |
| **ReproFlow** | Structured bug reporting and report completeness scoring |
| **APIWatch** | HTTP endpoint monitoring and incident tracking |
| **Project Intelligence** | Project health calculation and dashboards |

The application is built using MongoDB, Express.js, React.js, and Node.js.

It includes authentication, role-based access control, persistent database operations, request validation, error handling, automated backend and frontend tests, and a responsive frontend.

### Live deployment

DevNexus is deployed and accessible online.

- **Frontend application:** https://devnexus-frontend.onrender.com
- **Backend API:** https://devnexus-api-ibr6.onrender.com
- **Backend health check:** https://devnexus-api-ibr6.onrender.com/api/health
- **Source code:** https://github.com/Charmila182005/DevNexus

The frontend is hosted on Render as a Static Site, while the Express.js backend runs as a Render Web Service. MongoDB Atlas is used for cloud database persistence.

**Deployment note:** The backend uses Render's free instance, which may spin down after inactivity. The first request after an idle period may take longer to respond.

## 2. Problem statement

During software development, project information is often distributed across different tools and workflows.

For example:

- Project managers need to understand project progress.
- Developers need to know which tasks are pending or completed.
- Testers need a structured way to report bugs.
- Development teams need sufficient information to understand and investigate reported defects.
- Teams need to know whether important API endpoints are responding.
- Project stakeholders need an overview of the project's current condition.

When these activities are managed independently, it becomes harder to get a consolidated view of project progress and operational issues.

A task may be completed while unresolved bugs remain. An application may have an active project but an unavailable API endpoint. A bug report may be submitted without sufficient reproduction information.

DevNexus addresses this problem by bringing these workflows together through a shared project-based system.

## 3. Proposed solution

DevNexus provides a centralized project workspace with role-based access and connected project information.

The solution works through four functional areas:

**1. Project and task management**

Users with appropriate permissions can create and manage projects, organize tasks, and track task completion.

**2. Structured bug reporting**

Testers and other authenticated users can submit bug reports for projects they can access. The application evaluates report completeness and identifies missing information through ReproScore.

**3. API and service monitoring**

Developers and Admins can register HTTP(S) endpoints, run manual checks, review monitoring history, and inspect incidents associated with failed checks.

**4. Project health intelligence**

The application combines available task, bug, and API monitoring information into a project health score. Dashboards display the current project information according to the signed-in user's permissions.

The objective is not simply to display information from different modules, but to provide a consolidated view of project progress and operational health.

## 4. Project objectives

The main objectives of DevNexus are:

- Build a functional full-stack MERN application.
- Implement secure authentication and role-based authorization.
- Provide project and task management workflows.
- Support structured bug reporting and completeness evaluation.
- Monitor configured HTTP(S) endpoints.
- Maintain incident state based on monitoring results.
- Calculate project health from available project data.
- Provide role-specific dashboards.
- Persist application data using MongoDB.
- Validate API inputs and handle errors.
- Test important backend and frontend functionality.
- Maintain readable, modular, and documented code.

## 5. User roles and permissions

DevNexus supports three roles.

### Admin

The Admin has workspace-level access.

Responsibilities and permissions:

- View all projects.
- View workspace-level project information.
- Create and manage user accounts.
- Provision Developer and Tester accounts.
- View user and role counts.
- Assign Tester accounts to projects.
- View project health, bug reports, incidents, and API monitoring information.
- Perform administrative project operations.

The first Admin account is created using a backend bootstrap CLI command. Subsequent account provisioning is performed through authenticated Admin APIs.

### Developer

Developers work with projects they own.

Responsibilities and permissions:

- Create projects.
- View and manage owned projects.
- Create and update tasks.
- View project health information.
- Create and manage API monitors for accessible projects.
- Review bug reports.
- Update bug reports.
- Manage accessible incidents.

Developers cannot access unrelated users' private projects simply by changing frontend URLs or request parameters. Backend authorization and project ownership checks are applied.

### Tester

Testers focus on quality assurance and defect reporting.

Responsibilities and permissions:

- View projects they own or that an Admin has assigned to them.
- View accessible project information.
- View tasks and project health.
- Submit bug reports.
- Review bug-report information and ReproScore.

Testers cannot create or manage tasks, projects, API monitors, or incidents.

### Permission summary

| Feature | Admin | Developer | Tester |
| --- | --- | --- | --- |
| View all projects | Yes | No | No |
| View owned projects | Yes | Yes | Yes |
| View assigned projects | Yes | No | Yes |
| Create projects | Yes | Yes | No |
| Manage tasks | Yes | Yes | No |
| Submit bug reports | Yes | Yes | Yes |
| Update bug reports | Yes | Yes | No |
| Manage API monitors | Yes | Yes | No |
| View accessible project health | Yes | Yes | Yes |
| Manage incidents | Yes | Yes | No |
| Create user accounts | Yes | No | No |
| Assign Testers to projects | Yes | No | No |

Project access and permissions are checked by the backend, not only by hiding frontend navigation items.

---

## 6. Modules and features

### 6.1 DevPulse — Project and Task Management

DevPulse manages project information and task progress.

**Project management**

- Create projects.
- View project lists.
- View project details.
- Update project information.
- Delete projects.
- Apply project ownership and access restrictions.
- Assign Testers to projects through Admin controls.

Admins can see all projects. Developers can see projects they own. Testers can see projects they own or that have been explicitly assigned to them.

**Task management**

- Create tasks within accessible projects.
- View tasks.
- Update task status.
- Track task completion.
- Display task information in the project workspace.

The application supports task status tracking, including the `Completed` status used by the health calculation.

**Current implementation detail:** The Task API does not include a task-assignee field. The interface displays the task creator rather than a task assignee.

### 6.2 ReproFlow — Bug Reporting and Triage

ReproFlow provides a structured way to capture software defects.

A useful bug report should give developers enough information to understand what happened and investigate the problem.

The application supports:

- Bug-report submission.
- Project-based bug reporting.
- Bug-report listing.
- Bug-report detail views.
- Severity information.
- Status tracking.
- ReproScore calculation.
- Identification of missing report information.
- Role-based bug-report update permissions.

Any authenticated role can submit a report for an accessible project. Admins and Developers can update reports.

**ReproScore**

ReproScore evaluates the completeness of a bug report.

It helps identify missing information and encourages users to provide more useful reports.

A higher score indicates that the report contains more of the expected information.

Important distinction: ReproScore measures report completeness. It does not execute the application, reproduce the bug automatically, or prove that the reported defect is reproducible.

### 6.3 APIWatch — API Monitoring and Incident Management

APIWatch monitors configured HTTP(S) endpoints.

The purpose is to give development teams visibility into the response behavior of important services and APIs.

**Endpoint management**

- Register an endpoint.
- View registered endpoints.
- Update endpoint configuration.
- Delete endpoints.
- Associate monitoring with an accessible project.

Endpoint management is available to Admins and Developers, subject to project access rules.

**Manual monitoring**

Authorized users can trigger manual checks.

The application records monitoring outcomes and provides access to:

- Latest check information.
- Check history.
- Check statistics.
- Response status.
- Response time.
- Operational status.

For example, a successful Google Connectivity Check returned HTTP 204 during manual verification.

**Scheduled monitoring**

Scheduled checks are handled through `node-cron`.

The monitoring scheduler starts after the MongoDB connection has been established.

**Incident management**

APIWatch maintains incident information based on monitoring results.

- A failed check creates or updates an active incident for that endpoint.
- Repeated failures update the existing active incident rather than creating a separate active incident for every failure.
- A successful check recovers the active incident.
- Authorized Admins and Developers can review and manage accessible incidents.

**Monitoring security**

The backend includes protections for outbound endpoint requests:

- Restricts configured URLs to HTTP and HTTPS.
- Restricts ports to the default ports.
- Validates DNS results.
- Validates redirect destinations.
- Pins the selected address for the request.
- Applies request time and response-size limits.
- Stores sanitized monitoring outcomes rather than response bodies.

These controls help reduce server-side request forgery (SSRF) risks.

### 6.4 Project Intelligence — Project Health

Project Intelligence calculates a current health score using available information from the other modules.

The three components are:

1. Task completion.
2. Unresolved bugs.
3. API availability.

The dashboard uses these values to provide a consolidated view of the current project condition.

The score is calculated from current database records. Historical health snapshots and long-term health trends are not implemented.

---

## 7. How the modules work together

The main strength of DevNexus is that the modules operate around shared project information.

The following example illustrates the workflow:

1. A Developer creates a project.
2. The Developer creates tasks for that project.
3. An Admin assigns a Tester to the project.
4. The Tester accesses the assigned project and submits a bug report.
5. The bug report becomes available to the Developer for review and updating.
6. The Developer registers an API endpoint associated with an accessible project.
7. APIWatch performs manual or scheduled checks and records the outcomes.
8. Project Intelligence uses available task, bug, and API information to calculate current project health.

This creates a connected workflow:

**Project → Tasks → Bug Reports → API Monitoring → Project Health**

The project health score is a summary of available data, not a replacement for detailed task, bug, or monitoring information.

---

## 8. Technology stack

### Frontend

| Technology | Purpose |
| --- | --- |
| React.js | Component-based user interface |
| Vite | Frontend development and build tooling |
| JavaScript | Application logic |
| Axios | HTTP communication with backend APIs |
| CSS | User interface styling and layout |

### Backend

| Technology | Purpose |
| --- | --- |
| Node.js | JavaScript runtime |
| Express.js | REST API framework |
| Mongoose | MongoDB object modeling |
| JWT | Authentication tokens |
| bcrypt | Password hashing |
| node-cron | Scheduled monitoring checks |
| Request validators | Input validation |
| Node.js test runner | Backend automated testing |

### Database

| Technology | Purpose |
| --- | --- |
| MongoDB | Persistent application data |
| MongoDB Atlas | Managed MongoDB deployment |
| Mongoose | Database models and database operations |

### Development and quality tools

- Visual Studio Code.
- Git and GitHub.
- Code0 VS Code extension.
- GitHub Copilot Agent.
- npm.
- Node.js built-in test runner.

---

## 9. System architecture

DevNexus follows a client-server architecture.

The React frontend communicates with an Express REST API. The backend handles authentication, authorization, request validation, business logic, and database operations.

MongoDB stores persistent application information.

### Architecture diagram

```mermaid
flowchart TD
    User["Admin / Developer / Tester"]
    Frontend["React + Vite Frontend"]
    APIClient["Axios API Client"]
    API["Express REST API"]
    Auth["JWT Authentication"]
    RBAC["Role and Project Access Checks"]
    Validation["Request Validation"]
    Controllers["Controllers"]
    Services["Business Logic and Services"]
    Database[("MongoDB")]
    Scheduler["node-cron Scheduler"]
    Monitor["APIWatch Monitoring Service"]
    Targets["Configured HTTP(S) Endpoints"]

    User --> Frontend
    Frontend --> APIClient
    APIClient --> API
    API --> Auth
    Auth --> RBAC
    RBAC --> Validation
    Validation --> Controllers
    Controllers --> Services
    Services <--> Database
    Scheduler --> Monitor
    Monitor --> Database
    Monitor --> Targets
    Targets --> Monitor
```

### Frontend responsibilities

The React application provides:

- Login and registration interfaces.
- Role-specific dashboards.
- Project and task pages.
- Bug-report pages.
- API monitoring pages.
- Incident pages.
- Analytics and project health information.
- Loading, empty, and error states.

Axios is used to communicate with the backend.

### Backend responsibilities

The Express application provides:

- Authentication endpoints.
- JWT verification.
- Role-based authorization.
- Project ownership and access checks.
- Request validation.
- Business logic.
- Database interaction.
- Health calculations.
- Bug-report completeness calculations.
- API monitoring and incident management.
- Scheduled monitoring.

### Database responsibilities

MongoDB provides persistent storage for application records.

Mongoose is used for database models and database operations.

### Monitoring responsibilities

The APIWatch service performs validated outbound HTTP(S) requests, processes the monitoring results, and maintains monitoring and incident records.

---

## 10. Application workflows

### 10.1 Authentication workflow

1. A user registers or receives an account from an Admin.
2. The user submits login credentials.
3. The backend validates the credentials.
4. Passwords are checked using password hashing.
5. The backend issues a JWT for successful authentication.
6. The frontend uses the authenticated session information for protected application workflows.
7. Protected backend routes verify the JWT before processing requests.

Public registration creates Developer accounts only. It cannot be used to assign Admin or Tester roles.

### 10.2 Admin account and user management workflow

The first Admin is created using the backend bootstrap CLI.

After the first Admin exists:

1. The Admin signs in.
2. The Admin opens the Users section.
3. The Admin creates Developer or Tester accounts.
4. The Admin can review workspace user and role counts.
5. The Admin can assign existing Tester accounts to projects.

The backend restricts account provisioning and project Tester assignment to Admin users.

### 10.3 Developer workflow

1. The Developer signs in.
2. The Developer views owned projects.
3. The Developer creates or manages project information.
4. The Developer creates and updates tasks.
5. The Developer reviews submitted bug reports.
6. The Developer can register and monitor endpoints.
7. The Developer reviews project health and operational information.

### 10.4 Tester workflow

1. The Tester signs in.
2. The Tester views owned or Admin-assigned projects.
3. The Tester opens an accessible project.
4. The Tester submits a bug report.
5. The Tester reviews the submitted report and its ReproScore.

Testers do not receive task-management or monitoring-management permissions.

### 10.5 API monitoring workflow

1. An Admin or Developer registers an HTTP(S) endpoint for an accessible project.
2. The backend validates the endpoint configuration.
3. An authorized user can trigger a manual check.
4. The monitoring service performs the request.
5. The result is processed and stored.
6. Check history and statistics become available.
7. Scheduled checks run through the configured scheduler.
8. Failed checks create or update an active incident.
9. A successful check recovers an active incident.

---

## 11. Project health calculation

Project Intelligence uses **Health v1**, a weighted scoring model.

The score uses three components:

| Component | Weight | Calculation |
| --- | ---: | --- |
| Tasks | 40% | Completed tasks / total tasks × 100 |
| Bugs | 35% | 100 minus unresolved bug penalties, with a minimum of 0 |
| API availability | 25% | Successful-check percentage averaged across measured active endpoints |

### 11.1 Task score

The task score is calculated as:

```text
Task Score = (Completed Tasks / Total Tasks) × 100
```

Only tasks with the `Completed` status count as completed.

If a project has no tasks, the task component is unavailable.

### 11.2 Bug score

Unresolved bugs are reports with `Open` or `In Progress` status.

The following penalties are applied:

| Severity | Penalty |
| --- | ---: |
| Critical | 25 |
| High | 10 |
| Medium | 4 |
| Low | 1 |

The calculation is:

```text
Bug Score = max(0, 100 - Total Unresolved Bug Penalties)
```

Resolved and Closed reports are excluded.

A project with no bug records receives a bug score of 100.

### 11.3 API availability score

API availability is calculated using successful monitoring checks for active endpoints.

The calculation works as follows:

1. Consider active, non-deleted endpoints.
2. Use qualifying checks within the trailing 30-day window.
3. Calculate the successful-check percentage for each measured endpoint.
4. Average the measured endpoint percentages equally.

If there are no active monitors or no qualifying checks, the API availability component is unavailable.

Active endpoints without checks are excluded from the endpoint average and reflected in endpoint counts.

### 11.4 Overall health score

The overall score is a weighted mean of the available components.

```text
Overall Score =
Sum(Component Score × Component Weight)
-----------------------------------------
Sum(Available Component Weights)
```

The result is rounded to the nearest integer.

### 11.5 Coverage and health status

The available component weights determine coverage.

- If coverage is below 60%, the status is `insufficient_data` and `overallScore` is `null`.
- If coverage is 60% or higher but some components are unavailable, the status is `partial`.
- If all components are available, the status is `complete`.

The API also returns formula version information, component sample counts, and relevant record counts.

**Important:** Health v1 is a current-state calculation. It does not store historical health snapshots or calculate long-term trends.

The detailed implementation documentation is available at:

[Project Health Scoring Documentation](backend/docs/project-health-scoring.md)

---

## 12. ReproScore calculation concept

ReproScore is used by ReproFlow to evaluate bug-report completeness.

A bug report is more useful when it contains sufficient context for someone else to understand the reported problem.

ReproScore helps identify missing report information and provides a completeness indicator.

The application returns:

- A report completeness score.
- Information about missing fields.
- Bug-report details for review.

The score is intended to encourage better bug-report submissions.

**ReproScore is not an automated bug reproduction engine.** It does not execute test cases or independently verify the reported defect.

---

## 13. Backend API reference

All API endpoints are under:

```text
/api
```

API responses use JSON.

Except for the public health endpoint and public authentication registration/login routes, requests require a valid JWT:

```http
Authorization: Bearer <JWT>
```

### 13.1 Health and authentication

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/health` | Public |
| POST | `/api/auth/register` | Public; creates Developer accounts only |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET | `/api/auth/users` | Admin |
| POST | `/api/auth/users` | Admin |

The user-list endpoint returns user information and workspace role counts. It does not return password hashes.

### 13.2 Projects

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/projects` | Authenticated; results scoped by role |
| POST | `/api/projects` | Admin or Developer |
| GET | `/api/projects/health` | Authenticated |
| GET | `/api/projects/:projectId/health` | Authenticated |
| GET | `/api/projects/:projectId` | Authenticated |
| PATCH | `/api/projects/:projectId` | Admin or Developer |
| DELETE | `/api/projects/:projectId` | Admin or Developer |
| PUT | `/api/projects/:projectId/testers` | Admin |

### 13.3 Tasks

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/tasks` | Authenticated |
| POST | `/api/tasks` | Admin or Developer |
| PATCH | `/api/tasks/:taskId/status` | Admin or Developer |

Task results are scoped to accessible projects.

### 13.4 Bug reports

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/bugs` | Authenticated |
| POST | `/api/bugs` | Any authenticated role with project access |
| GET | `/api/bugs/:bugId` | Authenticated |
| PATCH | `/api/bugs/:bugId` | Admin or Developer |

### 13.5 API monitors

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/monitors` | Authenticated |
| POST | `/api/monitors` | Admin or Developer |
| GET | `/api/monitors/:monitorId` | Authenticated |
| PUT | `/api/monitors/:monitorId` | Admin or Developer |
| DELETE | `/api/monitors/:monitorId` | Admin or Developer |
| POST | `/api/monitors/:monitorId/check` | Admin or Developer |
| GET | `/api/monitors/:monitorId/checks` | Authenticated |
| GET | `/api/monitors/:monitorId/stats` | Authenticated |
| GET | `/api/monitors/:monitorId/latest` | Authenticated |

### 13.6 Incidents

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/incidents` | Authenticated |
| GET | `/api/incidents/:incidentId` | Authenticated |
| PUT | `/api/incidents/:incidentId` | Admin or Developer |
| POST | `/api/incidents/:incidentId/acknowledge` | Admin or Developer |
| POST | `/api/incidents/:incidentId/resolve` | Admin or Developer |

Resource access checks apply to individual project, monitor, and incident operations. Admins have workspace-level access; other roles are restricted to their accessible resources.

---

## 14. Security and validation

Security is an important part of DevNexus because the application includes authentication, user management, project ownership, and outbound HTTP monitoring.

### Authentication

- JWT-based authentication.
- Password hashing using bcrypt.
- Protected API routes.
- Token verification through backend middleware.

### Authorization

- Separate Admin, Developer, and Tester permissions.
- Project ownership checks.
- Explicit Tester project assignments.
- Backend enforcement of write permissions.
- Authenticated Admin-only user provisioning.
- Authenticated Admin-only Tester assignment.

### Request validation and error handling

The backend uses request validation and error-handling mechanisms to reject invalid requests and return structured API responses.

The frontend includes loading, empty, and error states for important workflows.

### APIWatch security

APIWatch performs outbound requests to user-configured endpoints. These requests require additional protections.

The implementation includes:

- HTTP(S)-only URL restrictions.
- Default-port restrictions.
- DNS validation.
- Redirect destination validation.
- Address pinning.
- Request time limits.
- Response-size limits.
- Sanitized monitoring-result persistence.

### Rate limiting

Authentication attempts and failed API requests are rate-limited by client IP.

Authenticated API requests are limited to 100 requests per user per 15-minute window.

The public health endpoint uses separate IP-based rate limiting.

---

## 15. Database and persistence

DevNexus uses MongoDB as its persistent database and Mongoose for data modeling and database operations.

The database supports the application's main workflows, including:

- User accounts and roles.
- Project information and ownership.
- Tester project assignments.
- Task information and status.
- Bug reports and their status.
- API monitor configuration.
- Monitoring check results.
- Incident information.

Application operations are performed through the backend rather than allowing the frontend to connect directly to MongoDB.

The backend uses authenticated requests, authorization checks, validation, and database operations to manage application data.

MongoDB Atlas was used as the managed database environment during development.

---

## 16. Project structure

```text
DevNexus/
├── .code0/
│   └── tasks/
│       └── Code0-generated planning and task records
│
├── backend/
│   ├── docs/
│   │   └── project-health-scoring.md
│   ├── scripts/
│   │   └── bootstrapAdmin.js
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   ├── test/
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── data/
│   │   ├── pages/
│   │   └── services/
│   ├── index.html
│   └── package.json
│
├── screenshots/
│   ├── admin-dashboard.png
│   ├── developer-dashboard.png
│   ├── tester-dashboard.png
│   ├── api-monitoring.webp
│   ├── bug-reports.webp
│   ├── dashboard.webp
│   └── tasks.webp
│
└── README.md
```

### Backend directory responsibilities

| Directory | Responsibility |
| --- | --- |
| `config/` | Database and application configuration |
| `controllers/` | Request handling |
| `middleware/` | Authentication and authorization |
| `models/` | Mongoose database models |
| `routes/` | API route definitions |
| `services/` | Business logic, health scoring, and API monitoring |
| `utils/` | Shared utilities, security checks, incident state, and ReproScore |
| `validators/` | Request validation |
| `test/` | Automated backend tests |
| `scripts/` | Administrative scripts such as first Admin bootstrap |

### Frontend directory responsibilities

| Directory | Responsibility |
| --- | --- |
| `components/` | Reusable UI components |
| `context/` | Authentication context |
| `pages/` | Application pages and workflows |
| `services/` | Axios configuration and API clients |
| `assets/` | Frontend assets |
| `data/` | Legacy sample fixtures |

There is no root-level package manifest. Backend and frontend dependencies are installed separately.

---

## 17. Installation and setup

### Prerequisites

Install the following before starting:

- Node.js 20.19+ in the 20.x line, or 22.12+.
- npm.
- Git.
- A reachable MongoDB Atlas cluster or another MongoDB deployment.

### Step 1 — Clone the repository

```bash
git clone https://github.com/Charmila182005/DevNexus.git
cd DevNexus
```

### Step 2 — Configure MongoDB Atlas

1. Create a MongoDB Atlas project and cluster.
2. Create a database user.
3. Configure Network Access to allow the development machine's IP address.
4. Obtain the MongoDB connection URI from Atlas.
5. Keep database credentials private.

### Step 3 — Configure the backend environment

From the repository root, copy the backend environment template:

```powershell
Copy-Item backend\.env.example backend\.env
```

Configure the following variables in the local `backend/.env` file:

| Variable | Description |
| --- | --- |
| `PORT` | Backend server port; default template value is 5000 |
| `NODE_ENV` | Runtime environment |
| `MONGODB_URI` | MongoDB connection URI |
| `JWT_SECRET` | Unique random secret of at least 32 bytes |
| `JWT_EXPIRES_IN` | JWT expiration duration |
| `CLIENT_URL` | Allowed frontend origin |

The template uses:

```text
PORT=5000
NODE_ENV=development
JWT_EXPIRES_IN=1h
CLIENT_URL=http://localhost:5173
```

Replace the template's secret and database URI placeholders with your own local values.

**Never commit `.env` files, database credentials, JWT secrets, or passwords.**

### Step 4 — Install backend dependencies

```powershell
Set-Location backend
npm install
```

### Step 5 — Create the first Admin

Run:

```powershell
npm run bootstrap:admin
```

The CLI asks for the Admin name, email, and password.

The password is entered through a hidden prompt. The script always creates an Admin role and refuses to create another Admin if one already exists.

### Step 6 — Install frontend dependencies

Open a second terminal from the repository root:

```powershell
Set-Location frontend
npm install
```

The frontend API client reads its backend URL from the Vite environment variable `VITE_API_URL`.

For local development, create a file named `frontend/.env` and add:

```env
VITE_API_URL=http://localhost:5000/api

---

## 18. Running the application

### Start the backend

From the `backend` directory:

```powershell
npm run dev
```

The backend listens on port 5000 by default.

### Start the frontend

From the `frontend` directory, open another terminal and run:

```powershell
npm run dev
```

Vite normally starts the frontend at:

```text
http://localhost:5173
```

Open that address in your browser.

The backend health endpoint can be checked at:

```text
http://localhost:5000/api/health
```

A successful response indicates that the API health route is responding. It does not independently verify every database operation or monitoring workflow.

---

## 19. Testing and verification

Testing was performed to validate important application functionality and identify implementation issues.

### Backend tests

The backend uses Node.js's built-in test runner.

Run:

```powershell
Set-Location backend
npm test
```

**Recorded result:**

- 49 tests passed.
- 0 tests failed.

The backend suite covers:

- Authentication and token-role checks.
- Protected account provisioning and user listing.
- Project Tester membership.
- Task API validation and authorization.
- ReproScore calculations.
- Project Health v1 calculations and access.
- APIWatch security behavior.
- Incident-state behavior.

The tests use mocked model operations. They do not establish that a live MongoDB Atlas deployment or real outbound endpoint monitoring works under every condition.

### Frontend tests

Run from the `frontend` directory:

```powershell
npm test
```

**Recorded result:**

- 3 tests passed.

Frontend tests use Node.js's built-in test runner and cover role-scoped bug summaries and task completion/due-date metrics.

There are no React component or browser automation tests configured.

### Frontend linting

Run:

```powershell
npm run lint
```

**Recorded result:** Passed.

### Production build

Run:

```powershell
npm run build
```

**Recorded result:** Passed.

### Manual workflow verification

The following workflows were manually checked in the running application:

| Workflow | Verification |
| --- | --- |
| Admin bootstrap and login | Verified |
| Admin dashboard | Verified |
| Admin user management | Verified |
| Tester project assignment | Verified |
| Developer login and dashboard | Verified |
| Developer project and task workflow | Verified |
| Tester login and dashboard | Verified |
| Tester bug-report workflow | Verified |
| Role-based project visibility | Verified |
| API endpoint registration | Verified |
| Manual API monitoring check | Verified |
| Monitoring history | Verified |
| Incident failure and recovery lifecycle | Not fully live-tested |

These results describe the checks performed during development, not a claim that every possible scenario has been tested.

---

## 20. Screenshots

The following screenshots show the application interface and its main role-based workflows.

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

---

## 21. AI-assisted development

AI tools were used as development assistants during the project. Different tools were used for different activities, and their contributions are documented separately.

### Code0 — planning and task organization

The required Code0 VS Code extension was used to create and organize project plans and development tasks.

The repository contains eight Code0-generated task records under `.code0/tasks/`. The local Code0 plans directory also contains six original plan files.

The recorded Code0-assisted planning activities include:

1. **Frontend dashboard planning:** Organized the responsive dashboard, module navigation, reusable components, and frontend structure.
2. **Backend authentication planning:** Defined the User model, password protection, JWT configuration, authentication middleware, role authorization, and request validation.
3. **Frontend authentication integration planning:** Organized protected routes, authenticated user information, logout, and login redirects.
4. **Registration workflow planning:** Defined registration form behavior, validation, safe feedback, and manual login after registration.
5. **Projects module planning:** Organized authenticated project CRUD operations, ownership rules, pagination, and frontend API integration.
6. **ReproFlow planning:** Organized backend bug-report APIs, validation, ReproScore integration, and frontend workflows.
7. **APIWatch planning:** Organized endpoint monitoring, incident management, scheduled checks, and frontend integration.
8. **APIWatch security planning:** Documented SSRF protection, DNS validation, redirect checks, request limits, incident lifecycle, and safe persistence.

**Scope of Code0 contribution:** These records demonstrate Code0-assisted planning and task organization. They do not claim that Code0 generated the submitted application source code.

### GitHub Copilot Agent

GitHub Copilot Agent was used separately to assist with frontend integration, connecting UI components to backend APIs, and documentation improvements.

### Developer involvement and independent verification

I configured the development environment, set up MongoDB Atlas, worked on application integration and workflows, reviewed generated suggestions, resolved issues, ran backend and frontend tests, and verified linting and production builds.

The application was checked through automated tests and manual role-based workflows.

The purpose of AI assistance was to support development and problem-solving while retaining responsibility for reviewing, understanding, and verifying the submitted implementation.

### Verification summary

| Activity | Result |
| --- | --- |
| Backend automated tests | 49 passed |
| Frontend automated tests | 3 passed |
| Frontend lint | Passed |
| Frontend production build | Passed |
| Admin workflow | Manually verified |
| Developer workflow | Manually verified |
| Tester workflow | Manually verified |

---

## 22. Known limitations and future improvements

DevNexus is a working project prototype, and some capabilities remain outside the current implementation.

### Current limitations

- The Task API does not support task assignees. The frontend displays task creators instead.
- There is no activity-feed API, so dashboards do not display fabricated activity records.
- Project health and analytics use current API-backed records. Historical health snapshots and time-series trends are not implemented.
- Password recovery is not implemented. Users must contact an Admin for account assistance.
- The frontend API URL is configurable through the `VITE_API_URL` environment variable. The application falls back to `http://localhost:5000/api` when the variable is not configured.
- A frontend `.env.example` file is not currently included.
- Public registration creates Developer accounts only. Tester and additional privileged accounts must be provisioned by an authenticated Admin.
- Backend tests use mocked database operations and do not connect to Atlas or make real outbound monitoring requests.
- The production application is deployed on Render and uses MongoDB Atlas. The free backend instance may spin down after inactivity, so scheduled APIWatch checks do not run continuously while the backend is asleep.
- The incident failure and recovery lifecycle has not been fully tested against live external monitoring conditions.
- There are no React component or browser automation tests configured.

### Possible future improvements

The following are potential enhancements, not claims about existing functionality:

1. Add task assignment and task ownership workflows.
2. Add an activity feed to record important project events.
3. Store historical project health snapshots.
4. Introduce project health trends and time-series analytics.
5. Add password recovery and account recovery workflows.
6. Make the frontend API URL environment-configurable.
7. Add React component tests and browser end-to-end tests.
8. Expand integration testing with a controlled MongoDB test environment.
9. Add more extensive live monitoring and incident recovery tests.
10. Introduce additional project reporting and collaboration capabilities.

---

## Conclusion

DevNexus brings project management, bug reporting, API monitoring, incident tracking, and project health insights into one MERN application.

The project demonstrates full-stack application development through React-based user interfaces, Express REST APIs, MongoDB persistence, JWT authentication, role-based authorization, request validation, monitoring workflows, automated testing, and technical documentation.

Its central idea is to provide a connected view of project progress and operational health rather than treating each development workflow as an isolated activity.

**Repository:** [DevNexus — GitHub](https://github.com/Charmila182005/DevNexus)

**Built with:** MongoDB, Express.js, React.js, Node.js, and supporting development tools.