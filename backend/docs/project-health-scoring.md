# Project Health Scoring (Health v1)

The project health API reports a deterministic, current score from task
completion, unresolved bug severity, and API monitor availability. It does not
store score snapshots or imply a historical trend.

## Components

| Component | Weight | Formula | Missing data |
| --- | ---: | --- | --- |
| Tasks | 40% | `Completed tasks / all tasks * 100` | Missing when the project has no tasks. |
| Bugs | 35% | `max(0, 100 - unresolved-bug penalties)` | Always available; zero bugs gives 100. |
| API availability | 25% | Mean of per-endpoint successful-check percentages | Missing when there are no active monitors or no qualifying checks. |

Task status `Completed` is the only completed status. Every task in the project
is included in the denominator.

Unresolved bugs are those in `Open` or `In Progress` status. `Resolved` and
`Closed` bugs do not incur a penalty. Penalties are applied per bug:

| Severity | Penalty |
| --- | ---: |
| Critical | 25 |
| High | 10 |
| Medium | 4 |
| Low | 1 |

The bug score cannot fall below zero. A project with no bug records has a bug
score of 100 because that component does not require existing bug records to be
meaningful.

API availability uses checks whose `checkedAt` timestamp is within the inclusive
window from calculation time minus 30 days through calculation time. Only
monitored endpoints with `isActive: true` and `deletedAt: null` are considered.
For each active endpoint with at least one check, its score is
`successful checks / total checks * 100`; those endpoint scores are averaged
equally. Active endpoints without checks are excluded from that average and
reported in the endpoint counts. If no active endpoint has a qualifying check,
API availability is missing.

## Overall score and coverage

The overall score is the weighted average of available component scores,
normalized by the sum of their weights, then rounded to the nearest integer:

```text
sum(component score * component weight) / sum(available component weights)
```

Coverage is the sum of the weights for available components. At coverage below
60%, the response has `status: "insufficient_data"` and `overallScore: null`.
At 60% or higher, a response is `partial` unless all three components are
available; with all components available it is `complete`. A score at exactly
60% coverage is calculated.

The Health v1 response contains:

- `formulaVersion` (`"health-v1"`), `calculatedAt`, `status`, and
  `coveragePercentage`.
- `overallScore`, which is `null` when coverage is insufficient.
- `components.tasks`, `components.bugs`, and
  `components.apiAvailability`, each with a score, weight, availability flag,
  and relevant sample counts. An unavailable component has `score: null`.
- Task counts include `sampleCount` and `completedCount`; bug counts include
  total, unresolved, severity, and penalty details; API counts include total
  checks, active endpoints, and endpoints with checks.

## API and access

- `GET /api/projects/health` returns the health result for each project visible
  to the signed-in user.
- `GET /api/projects/:projectId/health` returns one visible project’s health.
- Both endpoints require authentication. Admins can read all projects; other
  roles are restricted to projects they own. An inaccessible or missing
  project-specific resource returns 404.

The implementation performs grouped database aggregations and does not include
monitored URLs in health responses.
