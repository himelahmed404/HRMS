# Security

This document describes the security controls implemented in HRMS and the operational practices required to deploy and maintain it safely. See [docs/reports/SECURITY-REVIEW.md](docs/reports/SECURITY-REVIEW.md) for the source audit and engineering follow-ups.

## Authentication and session security

- **Better Auth + MongoDB:** Email/password authentication and session storage are handled by Better Auth with `@better-auth/mongo-adapter`.
- **Public sign-up disabled:** `POST /api/auth/sign-up` is blocked (`403`) at the Express layer (`HRMS-Server/src/app.ts`). Accounts are provisioned by administrators or via CLI scripts (`npm run addAdmin`, `npm run user`).
- **Password policy:** Enforced consistently on the server and UI: **12–128 characters** with at least one uppercase letter, lowercase letter, number, and symbol.
- **Session lifecycle:** Sessions expire after 7 days (`updateAge: 24h`) with a 60-second cookie cache. `useSecureCookies` is enabled when `PRODUCTION=true` / `NODE_ENV=production`.
- **Server-controlled fields:** `role`, `status`, `isDeleted`, and `mustChangePassword` are marked `input: false` in Better Auth so clients cannot self-assign privileges during auth requests.
- **Active-user enforcement:** `verifyUser` blocks disabled or soft-deleted users on every API request, not only at sign-in. Disabling or deleting a user revokes their sessions.
- **First-login password change:** CLI-created (`npm run addAdmin`) and CLI-reset (`npm run resetAdmin`) Admin accounts have `mustChangePassword: true` set.
- **One-time bootstrap:** `/api/setup-admin` is protected by `BOOTSTRAP_TOKEN`, rate-limited, and only succeeds when zero users exist in the database.

## Authorization (RBAC)

- All protected `/api/*` routes enforce server-side authentication (`verifyUser`) plus role (`requireRoles`) and/or granular permission (`verifyPermissions`) middleware.
- Client-side route guards and UI visibility checks are strictly for UX and are never relied upon for security.
- See [RBAC.md](RBAC.md) for system roles, permission groups, and route-level rules.

## HTTP, transport, and input hardening

- **Security headers:** `helmet` is enabled with HSTS in production (`maxAge: 31536000; includeSubDomains`), `x-powered-by` is disabled, and API responses set `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`.
- **CORS:** Configured via `ALLOW_ORIGIN` allow-list with credentials enabled only for listed origins.
- **Request parsing & limits:** `query parser` is set to `simple` and JSON bodies are capped at `1mb` (`express.json({ limit: '1mb' })`) to reduce parameter-pollution and payload-DoS risk.
- **Rate limiting:**
  - General `/api` traffic: in-memory limiter (`300` requests per `15` minutes per client IP).
  - Better Auth sign-in (`/sign-in/email`): `5` attempts per `15` minutes; general auth endpoints: `100` requests per `15` minutes.
  - Note: Because the general `/api` limiter is in-memory, multi-instance deployments should use a shared store (e.g., Redis) for cross-instance rate limiting.
- **Proxy awareness:** `trust proxy` is configured from `TRUST_PROXY` in `.env` so rate limiters and audit logs see the real client IP only when behind trusted proxies.

## Secrets and environment management

- Keep the root `.env` private and out of version control. Use [`.env.example`](.env.example) only as a template.
- Generate high-entropy secrets (32+ characters) for `BETTER_AUTH_SECRET` and `BOOTSTRAP_TOKEN`; placeholder values are rejected by startup/build validation (`HRMS-Server/scripts/validate-env.mjs`).
- Never pass production passwords as CLI arguments if shell history or process listings are shared; prefer the hidden interactive prompts in `npm run addAdmin` and `npm run resetAdmin`.
- Device API keys should be migrated to hashed verification (`npm run migrate:device-api-keys -- --help`) before production deployment.

## Audit logging and incident response

- `auditLoggerMiddleware` and `authSignInAuditMiddleware` record administrative actions and sign-in events.
- Never store passwords, session tokens, or API keys in employee notes, tickets, or logs.
- **If credentials or secrets are exposed:**
  1. Change the affected user password or run `npm run resetAdmin` for a locked-out Admin (this revokes all active sessions for that account).
  2. Rotate `BETTER_AUTH_SECRET`, `BOOTSTRAP_TOKEN`, or affected device keys and redeploy.
  3. Inspect `/api/audit-logs` and MongoDB access logs for unauthorized activity.

## Deployment checklist

- Serve all production traffic over HTTPS behind a trusted reverse proxy.
- Keep MongoDB private (do not expose port `27017` to the public internet).
- Follow [docker/README.md](docker/README.md) for container builds and never bake `.env` into Docker images.
