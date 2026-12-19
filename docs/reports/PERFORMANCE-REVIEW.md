# HRMS Performance Review

## Scope and method

Source-only performance audit and remediation of the Express/Mongoose backend and Next.js frontend. No real environment files or credentials were read, and no application requests, builds, tests, servers, or database operations were used.

## Prioritized implementation plan

| ID | Severity | Confidence | Effort | Where | Problem and planned fix | Compatibility / manual verification |
|---|---|---|---|---|---|---|
| P1 | High | Confirmed | M | `HRMS-Server/src/middlewares/verifyUser.middleware.ts`, auth config, role service | Each authenticated request resolves Better Auth session, user, and role; `/me` also does an unused role-list read. Enable short cookie/role caches with explicit role invalidation, retain the per-request disabled/deleted-user check, and remove the unused read. | Manually change a role and disable a user; permission changes should become visible within the cache TTL and disablement should take effect immediately. |
| P2 | High | Confirmed | M | Leave, payroll, support, offboarding, resignation, and attendance list services | Several list queries have no limit and load full documents. Add bounded queries, lean/select projections, and pagination inputs while preserving array data envelopes and updating callers where needed. | Manually request consecutive pages and verify records are neither duplicated nor omitted. |
| P3 | Medium | Confirmed | S | `HRMS-Server/src/module/dashboard/dashboard.service.ts` | Employee dashboard loads every task and calculates task counts in JavaScript. Replace full task reads with database counts and project only monthly attendance fields. | Compare dashboard totals and averages before/after on representative data. |
| P4 | Medium | Confirmed | M | Relevant Mongoose list models | Some observed list/sort filters lack matching compound indexes. Add indexes only for confirmed query patterns and list deploy-time duplicate/index-build checks. | Review `explain()` plans and index-build impact in staging; no index build is run by this pass. |
| P5 | Medium | Confirmed | S | Employee and shift search filters | Case-insensitive regex searches are unanchored, preventing useful index bounds. Escape and bound input and use prefix matching. | Manually search literal regex metacharacters and common prefixes; verify result compatibility. |
| P6 | Medium | Confirmed | S | Review queue and related list services | Independent source queries execute sequentially and list paths hydrate more fields than needed. Parallelize independent reads and use projections where response fields are known. | Compare aggregate result ordering and response fields manually. |
| P7 | Low | Confirmed | M | `HRMS-Server/src/app.ts`, `src/config/database.config.ts` | API responses are not compressed and the Mongoose pool is implicit. Add compression and configure a conservative explicit pool, documenting dependency and capacity assumptions. | Check compressed response headers and monitor connection count/latency after deployment. |
| P8 | Medium | Confirmed | M | UI dashboard, PDF generator, API client, context | The dashboard polls while hidden and the PDF library is statically imported; client requests have no timeout. Pause hidden-tab polling, defer PDF loading, and add request timeout handling. | Manually check the browser network panel while hidden, on PDF export, and during a slow API request. |
| P9 | Low | Needs check | S | Repository source files | Confirm source files contain no replacement-character corruption and remain UTF-8. Do not rewrite files unless corruption is actually found. | Review any changed source in an editor configured for UTF-8; no mass conversion is planned. |

## Findings and status

| ID | Severity | Where | Status | Source changes and remaining limits |
|---|---|---|---|---|
| P1 | High | `HRMS-Server/src/module/role/role.service.ts:12`, `src/middlewares/verifyUser.middleware.ts:23` | Fixed in source | Added 60-second role authorization caching with invalidation on role writes; user active/deleted status is still read on each authenticated request. Removed the unnecessary role-list read from profile/session processing. |
| P2 | High | `HRMS-Server/src/module/task/task.service.ts:7`, paginated list controllers/services | Open / partial | Bounded the audited leave, payroll, support, offboarding, resignation, attendance-device, and task list reads; updated relevant UI callers to request subsequent pages. Employee detail/activity still loads full department history; offset pagination remains expensive at deep pages. |
| P3 | Medium | `HRMS-Server/src/module/dashboard/dashboard.service.ts:28`, `src/module/task/task.service.ts:66` | Fixed in source | Dashboard and task metrics use database counts instead of loading all task documents; dashboard reads run independently in parallel. |
| P4 | Medium | `HRMS-Server/src/module/leave/leave.model.ts:100`, `src/module/resignation/resignation.model.ts:23`, `src/module/helpCenter/helpCenter.model.ts:30`, `src/module/offboarding/offboarding.model.ts:31`, `src/module/payroll/payroll.model.ts:70` | Fixed in source | Added indexes for leave, resignation, support, offboarding, and payroll filter/sort patterns. Index creation and query plans remain a staging responsibility. |
| P5 | Medium | `HRMS-Server/src/module/employee/employee.service.ts:213`, `src/module/shiftHoliday/shift/shift.controller.ts:75`, `src/module/task/task.service.ts:15` | Fixed in source / caveat | Escaped and capped search terms; employee/shift matching uses a prefix expression. Task title search preserves literal contains semantics with a bounded, case-insensitive regex; it can still require scanning matching employee tasks. |
| P6 | Medium | `HRMS-Server/src/module/reviewQueue/reviewQueue.service.ts:35`, `src/module/dashboard/dashboard.service.ts:28` | Fixed in source | Parallelized independent dashboard and review-queue reads and retained explicit projections on the reviewed list/populate paths. |
| P7 | Low | `HRMS-Server/src/app.ts:12`, `src/config/database.config.ts:18`, `src/config/env.config.ts:13` | Fixed in source | Added response compression and configured an explicit Mongoose pool size (`20` default, environment-bounded to `5`–`100`). |
| P8 | Medium | `HRMS-Ui/src/services/api.client.ts:50`, `src/components/modules/dashboard/EmployeeDashboard.tsx:190`, `src/components/modules/payslip/EmployeePayslipView.tsx:61` | Fixed in source | Paused dashboard data polling while hidden, added an API timeout, and deferred the payslip PDF library import. |
| P9 | Low | `HRMS-Server/src`, `HRMS-Ui/src` | No change required | A source scan found no replacement-character corruption in the server or UI source trees; no mass encoding conversion was performed. |

The source review also confirms existing offset pagination can become expensive at high page numbers. Shared pagination rejects offsets above 100,000, while merged review/recycle feeds use a lower 10,000 offset cap. Cursor pagination would require a coordinated API/UI contract change and remains a design follow-up.

Employee detail/activity responses still include the employee's full department-assignment history (`HRMS-Server/src/module/employee/employee.service.ts:316`); no pagination contract was added for that detail view. A few exported department-assignment history helpers also remain unbounded, though no active route call sites were found during this pass.

## Needs deploy-time action

- Review new Mongoose indexes and build them in staging after checking for duplicate data and write impact.
- Configure `TRUST_PROXY` only with the known proxy hop count or trusted proxy subnet(s).
- Use a shared rate-limit store for multi-process/multi-instance deployments.
- Install the updated server manifest dependencies before deployment.
- Monitor connection-pool sizing and compressed response behavior under representative production load.

## Not verified

No build, type-check, test, application request, benchmark, `explain()` plan, database operation, or runtime verification was performed for this pass, as required by the supplied audit task.
