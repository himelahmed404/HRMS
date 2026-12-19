# HRMS Changelog

Consolidated from `CHANGELOG-FIXES.md` and `FIXES-LOG.md`.

## Environment & Tooling

- Added root `.env` loading for `HRMS-Server` and `HRMS-Ui` while preserving app-local environment files.
- Added Better Auth-backed user creation (`npm run user`, `npm run addAdmin`) and password reset (`npm run resetAdmin`) CLI scripts, plus `.gitignore` rules for `seed-users-credentials*`.
- Added an additive, guarded demo-data seeder (`npm run seed:demo-organization` in `HRMS-Server`) for 5 Admin, 10 HR, and 20 Employee test accounts across 30 days of sample workflows.
- Added `npm run migrate:device-api-keys` to migrate existing plaintext device API keys to SHA-256 digests without printing them.

## Security & Authorization Hardening

- Disabled public Better Auth sign-up (`POST /api/auth/sign-up` returns `403`) and marked `role`, `status`, `isDeleted`, and `mustChangePassword` as `input: false` in Better Auth.
- Added sign-in rate limiting (5 attempts / 15 min), general `/api` rate limiting (300 req / 15 min), and security headers (`helmet`, HSTS in production, strict API CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- Protected `/api/setup-admin` with `BOOTSTRAP_TOKEN`, input validation, rate limiting, and a one-time database lock.
- Enforced active account state (`status !== 'disabled'`, `isDeleted !== true`) and server-side role/permission checks on protected routes.
- Restricted privileged payroll, audit-log, and role-management routes; added safeguards against self-demotion/deactivation and removing the last active Admin.
- Secured attendance device punch ingestion with hashed (SHA-256) device API keys and constant-time comparison.
- Added timezone-aware date helpers with invalid-timezone validation and sanitized database error logging.

## Workflows, Localization & UX

- Time-correction requests now remain `PENDING` until approved or rejected by HR/Admin in the review queue.
- Hardened review-queue state transitions, recycle-bin restoration/deletion, and leave overlap/balance checks.
- Improved login redirects, route/menu permissions, mobile navigation, dialog/keyboard accessibility, and notification error feedback.
- Added Bangla (`bn`) localization and locale-aware dates/numbers across dashboards, directory, departments, roles, shifts, holidays, assets, attendance, leave, payroll/payslip, reports, resignation, offboarding, help center, audit logs, recycle bin, settings, and shared UI components.
- Clarified in the leave-request UI that supporting file contents are not uploaded (only the filename is recorded).
- Payroll/payslip remain placeholder views and the Admin system-settings form uses local state until wired to persistent endpoints.
