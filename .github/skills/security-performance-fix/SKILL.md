---
name: security-performance-fix
description: Audit a web project (Express + MongoDB/Mongoose + Better Auth backend, Next.js/React frontend) for security and performance problems, write a prioritized fix plan, implement the fixes safely, and produce review reports. Use when asked to "check security", "check performance", "audit", "harden", "optimize", or "plan and fix bugs".
---

# Security and Performance: Check, Plan, Fix

Save this file as `.github/skills/security-performance-fix/SKILL.md` (Copilot agent skill).

## Ground rules (always)
- Read and edit source only. **Do not run builds, dev servers, tests, migrations or database commands** unless the user says so in this conversation. Say "not verified at runtime" in every report.
- Never open, print or write real secrets (`.env*`, tokens, keys, credential files). Use placeholders.
- No destructive changes: no dropping collections, no deleting data, no force-pushing.
- Keep public API shapes stable. If a fix needs a breaking change, stop and list it for the user.
- Match existing code style and patterns. Small commits, one finding per commit.
- Prefer existing dependencies. Ask before adding any new package (`helmet` and `compression` are fine for Express).
- Be honest about confidence. Mark a finding **Confirmed** (you traced the exact code path), **Likely**, or **Needs check**.

## Workflow

### 1. Recon (10 minutes)
- List the apps, framework versions, entry points (`app.ts`, `server.ts`, `next.config.ts`), auth setup, route registry, middleware order.
- Read existing `SECURITY-REVIEW.md`, `UI-UX-REVIEW.md`, `CHANGELOG`, regression docs so you do not repeat fixed items.
- Note how auth, roles and permissions are enforced (middleware chain per route).

### 2. Scan
Use grep recipes in the checklists below, then read the surrounding code. Do not report a grep hit without reading it.

### 3. Triage
Rate each finding:
| Severity | Meaning |
|---|---|
| Critical | Remote exploit, auth bypass, data leak of many users, RCE |
| High | Privilege escalation, injection, DoS from a normal user, large perf cliff |
| Medium | Needs a precondition, limited data exposure, noticeable slowness |
| Low | Hardening, hygiene, small perf win |

Add: Confidence (Confirmed / Likely / Needs check), Effort (S/M/L), Risk of fix (what could break).

### 4. Plan
Write the plan **before** editing. Order: Critical/High security → High performance → Medium → Low. Group changes that touch the same file. For each item write:
```
### <ID> — <title>  [Severity | Confidence | Effort]
Where: path:lines
Problem: one or two sentences, with the exact bad pattern
Fix: concrete change (files to add/edit, function names)
Compat: API/UI/data impact
Verify (manual): how a human checks it without the agent running anything
```
Show the plan to the user and continue unless they object.

### 5. Fix
- Implement in plan order. Re-read each edited file after editing. Check imports, ESM `.js` suffixes (server), unused variables, type shape.
- Add shared helpers instead of repeating code (for example `query.util.ts`).
- Add comments only where the reason is not obvious (cache TTLs, invalidation, trust-proxy).

### 6. Report
Update or create `SECURITY-REVIEW.md` and `PERFORMANCE-REVIEW.md` at the repo root:
- Findings table (ID, severity, file, lines, issue, status Fixed/Open, confidence)
- What changed
- **Needs deploy-time action** (env vars, index builds, data checks, cache flush)
- **Not verified** (no build, no runtime test)
- **Remaining risks**

## Security checklist

### Authentication and sessions
- Public sign-up disabled? Role/status fields server-controlled (`input: false`)?
- Password rules consistent everywhere (min 12, max 128). Password change revokes other sessions (`revokeOtherSessions`).
- Session cookie: `secure`, `httpOnly`, `sameSite`, expiry, cookie cache TTL.
- Brute force: per-IP **and** per-account limits on sign-in. First-admin/bootstrap route locked and rate limited.
- Disabled/deleted users blocked on every request, not only at sign-in.

### Authorization
- Every route has an auth middleware; grep: `router\.(get|post|put|patch|delete)` and check each chain includes `verifyUser` plus a permission/role guard. Unauthenticated routes must be intentional (health, device webhook with its own auth).
- Object-level checks (IDOR): a normal user cannot read/change another user's record by id, email or query param. Check `payslip`, `leave`, `task`, `notification`, `attendance`, `asset` routes.
- Mass assignment: grep `req.body` passed whole into `create`, `update`, `$set`, `Object.assign`, spread.
- Last-admin and self-demotion protections still hold.

### Injection and input
- NoSQL: values from `req.query`/`req.body` used in filters must be coerced to strings/enums; grep `\$regex|\$where|\$expr|new RegExp`. Escape regex, cap length. Consider `query parser` = `simple`.
- Validate types, lengths, enums, ObjectId format, date formats on every write endpoint.
- Pagination: always `page >= 1`, `1 <= limit <= 100`.
- Body size limits; file upload type/size/path checks if uploads exist.
- SSRF/open redirect: grep `fetch(`, `redirect`, `callbackUrl`, `next=` params. Redirect targets must be local paths.

### Transport, headers, CORS
- CORS allow-list from env, `credentials` only for listed origins. Be aware that requests without `Origin` are allowed.
- Server: `helmet`, HSTS in production, `X-Powered-By` off, strict API CSP.
- Next.js: `headers()` with CSP, frame protection, nosniff, referrer policy, permissions policy.
- `trust proxy` set correctly for the deployment; rate limit key uses the real client IP.

### Data exposure
- Responses never include password hashes, tokens, API keys, internal flags. Use `.select()` or DTOs. Check `findByIdAndUpdate` / `save()` results returned directly.
- Errors: 5xx messages generic; no stack traces, no connection strings, no raw Mongoose errors.
- Logs: no passwords, tokens, device keys, full request bodies.
- Audit log: actor, action, target, IP, outcome; denied attempts and auth events included; retention policy.

### Secrets and dependencies
- No secrets in repo, README or client bundle (`NEXT_PUBLIC_*` is public). Device/API keys stored hashed and compared in constant time.
- Review `package.json` for outdated/unmaintained packages; recommend `npm audit` for the user to run.

### Frontend
- No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, unsanitized `href`/`src` from user data. Check `target="_blank"` has `rel="noopener noreferrer"`.
- Client route guards are UX only; server must enforce. Tokens not stored in `localStorage` (cookies are fine).
- API client: timeout, 401 handling, no secrets, no unsafe URL building from user input.

## Performance checklist

### Database (usually the biggest win)
- Indexes match real filters and sorts. For each model list the queries (`find`, `findOne`, `countDocuments`, `sort`) and the compound index that serves them. Unique indexes need a duplicate-data check before deploy.
- Unbounded `.find()` with no `limit`; add pagination, `.lean()`, `.select()`.
- N+1: `await` inside `for`/`map`/`forEach` that hits the DB. Replace with `$in`, `bulkWrite`, `aggregate`.
- `populate` always with `select`; avoid deep populate on lists.
- Counting/aggregation in JS after loading all docs → use `countDocuments` or `$group`.
- Non-anchored, case-insensitive regex cannot use an index → prefix match or text index.
- `skip` with very large offsets → cursor/range pagination for big collections (audit logs, attendance).
- Connection pools sized; no duplicate clients without reason.

### Request path
- Per-request auth work: count DB round trips in the auth middleware. Use session cookie cache and short TTL caches with explicit invalidation.
- Run independent queries with `Promise.all`.
- `compression`, sensible `Cache-Control`/ETag for static-ish GETs (holidays, settings, roles).
- Avoid doing heavy work inside the request (PDF/CSV generation, big reports) — stream or move to a job.
- In-memory structures (rate limiter, caches) have cleanup and size bounds.

### Frontend
- Heavy libraries (`jspdf`, charts, editors) via dynamic `import()`.
- Large dictionaries/locales loaded per language, not for everyone.
- Components over ~400 lines: split; memoize rows and expensive children; avoid state that ticks every second at the top of a big tree.
- Effects: cleanup with `AbortController`, no duplicate fetches, pause polling when the tab is hidden.
- Prefer server components for read-only data; keep `"use client"` at the leaves.
- Lists: pagination or infinite scroll with a stable `key`; virtualize if over ~200 rows.
- Images: `next/image`, correct sizes. Fonts: `next/font`.

## Grep recipes
```
# server
grep -rnE "\$regex|new RegExp|\$where|\$expr" src
grep -rnE "req\.(body|query|params)" src | grep -vE "typeof|String\(|Number\("
grep -rnE "\.find\(\)|\.find\(\{\}\)" src
grep -rnE "parseInt\(.*limit|Number\(.*limit" src
grep -rnE "await .*(findOne|findById|find\(|countDocuments)" src   # then check if inside loops
grep -rnE "\.index\(" src
grep -rnE "router\.(get|post|put|patch|delete)" src | grep -v verifyUser
grep -rnE "console\.(log|error)" src
# ui
grep -rnE "dangerouslySetInnerHTML|innerHTML|eval\(|localStorage|sessionStorage" src
grep -rnE "setInterval|useEffect\(" src
grep -rnE "from ['\"](jspdf|xlsx|chart\.js|recharts)" src
```

## Output style
- Lead with a short summary and a severity table, then the plan, then the changes.
- Cite `path:line` for every claim. Say what you did not check.
- Do not pad. No praise, no filler, no restating the whole code.
