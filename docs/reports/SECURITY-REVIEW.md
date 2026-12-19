# HRMS Security Review

## Scope and method

Source-only security audit and remediation covering authentication, authorization, employee lifecycle, attendance-device ingestion, and related server configuration. No real environment files or credentials were read, and no application requests, builds, tests, or database operations were used.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | HRMS-Server/src/module/attendance/device.model.ts | 34 | Device API keys were stored in plaintext at rest and could be reused by anyone with database read access. Fixed in source: only SHA-256 digests are now stored. | 9/10 |
| 2 | 🟡 MEDIUM | HRMS-Server/src/module/attendance/attendance.route.ts | 208 | A signed-in employee could submit attendance corrections that immediately changed attendance without HR/Admin review. Fixed in source: corrections remain pending until an authorized reviewer approves them. | 9/10 |

## Remediation and deployment notes

- New device keys are hashed before persistence and compared using a fixed-length, timing-safe digest comparison.
- Run `npm run migrate:device-api-keys` against the intended database before deploying the digest-only verifier. The migration does not print raw keys.
- Employee time corrections are now queued and require HR/Admin review before attendance is modified.
- Device provisioning is currently internal; the raw key must remain available to the device/operator and should not be logged or returned by API responses.
- The in-memory rate limiter is per process. Multi-instance deployments need a shared rate-limit store for consistent enforcement.

## Verification limitations

This report is based on source inspection. No runtime, build, type-check, integration, or database migration verification was performed.

## Follow-up audit plan

The following items are prioritized for the current security/performance implementation pass. Existing fixes above remain separate and unchanged.

| ID | Severity | Confidence | Effort | Where | Problem and planned fix | Compatibility / manual verification |
|---|---|---|---|---|---|---|
| S1 | High | Confirmed | M | `HRMS-Server/src/module/*` | Query values reach filters with inconsistent coercion, regex escaping, and length limits. Add shared string, regex, and pagination helpers; apply them to query-backed filters. | Keep response shapes; manually send array/object, oversized, malformed-page, and regex-metacharacter query values and confirm safe bounded behavior. |
| S2 | High | Confirmed | M | `HRMS-Server/src/app.ts`, `src/config/env.config.ts`, `src/middlewares/rateLimit.middleware.ts`, `src/config/auth.config.ts` | Only sign-in/bootstrap routes are throttled, the limiter is per-process, and proxy trust is implicit. Add a global API limit, pluggable keying/cleanup, explicit default-off proxy trust, and Better Auth sign-in throttling. | Multi-instance limits still require a shared store; manually verify 429 behavior and correct client IP behind the configured proxy. |
| S3 | Medium | Confirmed | M | `HRMS-Server/src/config/auth.config.ts`, auth/employee controllers, profile/password UI | Password lengths and rules differ; password change does not revoke other sessions. Enforce a consistent 12–128 character policy with character-class checks and revoke other sessions. | Existing passwords are not changed; manually exercise valid/invalid account creation, reset, and change flows and verify old sessions are rejected. |
| S4 | Medium | Confirmed | S | `HRMS-Server/src/module/employee/employee.route.ts`, `employee.controller.ts` | `/employees/me` performs an inline write and returns a model document. Move it into a validated controller and return only an explicit safe profile DTO. | Preserve route and response envelope; verify only the caller's name changes and no internal fields are returned. |
| S5 | Medium | Confirmed | M | `HRMS-Server/src/app.ts`, `HRMS-Ui/next.config.ts` | API hardening headers are partial and production HSTS/frontend security headers are missing. Add Helmet/HSTS and compression where dependencies can be updated safely, plus Next headers if the installed local guide is available. | Preserve the strict API CSP and CORS; manually inspect response headers over HTTPS and HTTP. |
| S6 | High | Confirmed | M | Query-backed controllers and list services in `HRMS-Server/src/module` | Several list endpoints accept uncapped pagination or return whole collections. Normalize pagination to page ≥ 1 and limit 1–100, and bound heavy list reads while retaining the existing response envelope. | Manually verify first/next pages and filters on large fixtures; API `data` remains an array. |
| S7 | Medium | Confirmed | M | `HRMS-Server/src/middlewares/auditLogger.middleware.ts`, `src/app.ts` | Successful mutations are logged with username rather than email; denied mutations and sign-in outcomes are omitted. Record actor, target, IP, and status without logging credentials or request bodies. | Manually verify successful/denied mutation and sign-in events; confirm secrets are absent from log details. |
| S8 | Low | Likely | S | `HRMS-Server/src/routecontroller.ts`, `HRMS-Ui/src/services/api.client.ts`, UI package metadata | Review duplicate route aliases, client timeout/401 handling, and package identity. Keep current API aliases compatible while hardening client requests and correcting metadata. | Confirm existing `/payslip` and `/payroll` callers continue to work and expired sessions route to sign-in once. |

## Current implementation status

| ID | Severity | Where | Status | Source changes and remaining limits |
|---|---|---|---|---|
| S1 | High | `HRMS-Server/src/utility/query.util.ts:1`, query controllers | Fixed in source | Added bounded query-string coercion, regex escaping, and pagination helpers; applied to query-backed list/search endpoints. |
| S2 | High | `HRMS-Server/src/app.ts:18`, `src/config/auth.config.ts:58`, `src/middlewares/rateLimit.middleware.ts:10` | Open / partial | Added an API-wide 300-request/15-minute per-IP limit, capped and cleaned in-memory limiter state, default-off proxy trust, and Better Auth sign-in throttling. Per-account throttling and shared storage for multi-instance deployments remain open. |
| S3 | Medium | `HRMS-Server/src/utility/password.util.ts:1`, `src/module/auth/auth.controller.ts:66`, profile/reset UI | Fixed in source | Enforced the 12–128 character password policy in Better Auth, password changes, employee creation, reset/profile forms, and `scripts/create-user.mjs`; password changes revoke other sessions. Existing passwords are not forcibly changed. |
| S4 | Medium | `HRMS-Server/src/module/employee/employee.route.ts:8`, `employee.controller.ts:14` | Fixed in source | `/employees/me` uses a validated controller and a selected, safe response shape. |
| S5 | Medium | `HRMS-Server/src/app.ts:12`, `HRMS-Ui/next.config.ts` | Open / partial | Added Helmet, production HSTS, explicit API headers, and compression. Next.js response headers remain open: the required local Next.js headers guide was not present under `HRMS-Ui/node_modules/next/dist/docs`, so `next.config.ts` was not changed. |
| S6 | High | `HRMS-Server/src/utility/query.util.ts:21`, list controllers/services | Open / partial | Normalized page/limit handling and bounded the audited list reads, including merged review/recycle feeds and employee task history. Employee detail still includes unbounded department-assignment history; maximum offsets can also be costly near their cap. |
| S7 | Medium | `HRMS-Server/src/middlewares/auditLogger.middleware.ts:10` | Open / partial | Mutation successes and 401/403 denials are audited without request bodies; sign-in success/failure is recorded. Sign-in records intentionally retain an `unknown` actor because the auth request body is not captured by this middleware. |
| S8 | Low | `HRMS-Ui/src/services/api.client.ts:25`, `HRMS-Ui/package.json:2` | Fixed in source | API client now has a timeout, conditional JSON headers, falsy-body serialization, and one-time 401 navigation; UI package metadata is `hrms-ui`. Existing `/payslip` and `/payroll` aliases are preserved. |

### Changes made

- Added `HRMS-Server/src/utility/query.util.ts` and `password.util.ts` and applied their helpers to the audited query/password paths.
- Added global API throttling, explicit proxy trust configuration, bounded in-memory limiter cleanup, Helmet headers, production HSTS, and response compression.
- Added safe profile updates, account/session safeguards, cached role authorization data with mutation invalidation, and audit events for mutation outcomes and sign-in outcomes.
- Bounded list reads, added query indexes, improved dashboard/task counts, and updated the task list to load pages rather than fetching an employee's full task history.
- Updated the frontend API client, password forms, dashboard polling, and deferred payslip PDF loading.

### Needs deploy-time action

- Install the updated server manifest dependencies before deployment (`helmet`, `compression`, and `@types/compression`); no lockfile is tracked by the repository's current ignore rules.
- Configure `TRUST_PROXY` only for the actual trusted proxy hop count or subnet(s). Leave it unset otherwise.
- Use a shared rate-limit store and add per-account sign-in throttling before operating multiple API instances or exposing the service to higher-risk traffic.
- Review/build the added MongoDB indexes in staging after duplicate-data and write-impact checks.
- Add frontend security headers only after the required installed Next.js guide is available and reviewed.
- Preserve the existing device-key migration requirement: run `npm run migrate:device-api-keys` against the intended database before deploying digest-only device-key verification.

### Not verified

No build, type-check, tests, application requests, servers, migrations, database operations, or runtime checks were run for this pass, as required by the supplied audit task.

### Remaining risks

- The in-memory global limiter is per process; it cannot provide consistent limits across workers/instances. Per-account sign-in throttling remains unimplemented.
- The frontend does not yet set the requested Next.js security headers.
- Sign-in audit records contain outcome, IP, and status but not the account identifier.
- Requests rejected by the global 429 limiter are rejected before the mutation-audit middleware and are not written to the audit collection.
- Offset pagination remains less efficient for deep pages; merged review/recycle feeds also have bounded per-source reads.
- Existing application paths outside the reviewed modules may require additional route-level authorization or input validation review.
