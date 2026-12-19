# HRMS

HRMS is a full-stack Human Resources Management System for managing employees, roles and permissions, departments, attendance, shifts, holidays, leave policies and requests, payroll and payslips, company assets, resignations, offboarding, reports, audit logs, and recycle-bin recovery.

**Live demo:** [Open HRMS](https://hrms-ui-n9bk.onrender.com/login?redirect=%2Fdashboard)

## Project structure (what is what)

```text
HRMS/
├─ .github/                  # Copilot instructions, skills, and CI workflow
├─ docker/                   # Dockerfiles and Compose setup
├─ docs/                     # Consolidated documentation, API docs, collections, reports, and changelog
├─ HRMS-Server/              # Express 4 + TypeScript (ESM) + Mongoose + Better Auth API
├─ HRMS-Ui/                  # Next.js 16 + React 19 + Tailwind CSS 4 + DaisyUI 5 portal
├─ .env.example              # Root environment template
├─ package.json              # npm workspaces root scripts
└─ README.md
```

## How it works

1. **Frontend (`HRMS-Ui`)** renders the portal UI and sends authenticated requests (`credentials: 'include'`) to the backend under `/api`.
2. **Authentication (`Better Auth`)** is mounted at `/api/auth/*` on `HRMS-Server`. Public self-registration (`/api/auth/sign-up`) is disabled; accounts are created by an administrator or via the CLI (`npm run addAdmin` / `npm run user`).
3. **Authorization (RBAC)** is enforced on every protected API route via `verifyUser` (active session + non-disabled/non-deleted user check) and `verifyPermissions` / `requireRoles` middleware.
4. **Database (`MongoDB`)** is shared between Better Auth (`@better-auth/mongo-adapter`) and Mongoose models.

## Tech stack (what is used)

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, DaisyUI 5, React Icons, jsPDF |
| **Backend** | Node.js 20.9+, Express 4, TypeScript 5, Better Auth 1.7, Helmet, Compression, CORS |
| **Database** | MongoDB, Mongoose 8, `@better-auth/mongo-adapter` |
| **Tooling & Deployment** | npm workspaces, `tsx`, `concurrently`, Docker & Docker Compose |

## Feature documentation

- [Security Guide (`SECURITY.md`)](SECURITY.md) — Authentication, authorization, HTTP hardening, rate limits, secrets, and incident response.
- [Role-Based Access Control (`RBAC.md`)](RBAC.md) — System roles (`Admin`, `HR`, `Employee`), permission groups, and route-level enforcement.
- [Leave Management (`LEAVE-MANAGEMENT.md`)](LEAVE-MANAGEMENT.md) — Leave policy defaults, employee request flow, balance reservation, and review queue workflow.

## Requirements

- **Node.js** 20.9 or later
- **npm** 10+ (or pnpm 10+)
- **MongoDB** (local instance or hosted URI)

## Install and configure

Run these commands from the repository root:

```bash
npm install
```

Create the root `.env` file from [`.env.example`](.env.example):

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux:**
  ```bash
  cp .env.example .env
  ```

Edit `.env` and replace all placeholder values (especially `MONGO_URI`, `BETTER_AUTH_SECRET`, and `BOOTSTRAP_TOKEN`—at least 32 characters each).

- `HRMS-Server` loads the root `.env` at runtime.
- `HRMS-Ui` embeds `NEXT_PUBLIC_API_URL` at build time (rebuild `HRMS-Ui` if you change it).
- **Never commit `.env` or share its secrets.**

## Run locally

Start both the backend API and frontend web app together:

```bash
npm run dev
```

Default local URLs:

- **Web application:** <http://localhost:3000>
- **API base:** <http://localhost:5000>
- **Health check:** <http://localhost:5000/api/health>

To run each service separately:

```bash
npm run server
npm run client
```

## Create an administrator from the shell

**Interactive (recommended — hides password input):**

```bash
npm run addAdmin
```

**Non-interactive (both forms work):**

```bash
npm run addAdmin --email=admin@admin.com --password="Strong-Password1!"
# or with npm's -- separator:
npm run addAdmin -- --email=admin@admin.com --password="Strong-Password1!"
```

Notes:
- Passwords must be **12–128 characters** and include **uppercase**, **lowercase**, a **number**, and a **symbol**.
- The script creates the user, ensures the `Admin` role exists with full permissions, assigns `role: "Admin"`, and sets `mustChangePassword: true` so the admin is prompted to update their password after first sign-in.
- It will not overwrite an existing account with the same email.
- To create a standard user (with an interactive prompt asking whether to grant Admin), run `npm run user`.

## Change or reset an administrator password

- **While signed in:** Use the password-change form in **Profile**. Your current password is required, and other active sessions are revoked after the change.
- **If forgotten (shell reset):** Self-service email recovery is not configured. Run `resetAdmin` from a trusted machine with the root `.env` configured:

  ```bash
  npm run resetAdmin
  # or non-interactively:
  npm run resetAdmin --email=admin@admin.com --password="New-Strong-Password1!"
  npm run resetAdmin -- --email=admin@admin.com --password="New-Strong-Password1!"
  ```

  This updates the credential for an active `Admin` account, revokes all existing sessions for that user, and sets `mustChangePassword: true`.

## Build and start (production)

```bash
npm run build
npm run start
```

## Run with Docker Compose

Docker Compose runs the `server` and `frontend` services using the `MONGO_URI` in your root `.env` (MongoDB Atlas, a hosted MongoDB instance, or your own MongoDB). An optional bundled `mongo` service is also available via `--profile local-db`. See [the Docker guide (`docker/README.md`)](docker/README.md) for full details.

```bash
docker compose --env-file .env -f docker/compose.yaml up -d --build
```

## Deploy to Render

The root [`render.yaml`](render.yaml) Blueprint provisions the UI and API services. See the [Render deployment guide](docs/deployment-render.md) for MongoDB and URL setup.

## API overview

Custom API routes are mounted under `/api`, and Better Auth endpoints are mounted under `/api/auth`.

| Prefix | Area |
| --- | --- |
| `/api/me`, `/api/profile/*`, `/api/setup-admin` | Current session, profile, and one-time first-admin bootstrap |
| `/api/employees`, `/api/departments`, `/api/department-assign` | Employees and organization structure |
| `/api/roles` | Roles and RBAC permissions |
| `/api/attendance`, `/api/shifts`, `/api/holidays` | Attendance, shifts, and holidays |
| `/api/leave` | Leave policy, balances, and requests |
| `/api/payroll`, `/api/payslip` | Payroll runs and payslips |
| `/api/assets` | Asset inventory and assignments |
| `/api/review-queue`, `/api/resignations`, `/api/offboarding` | Approvals and employee offboarding |
| `/api/audit-logs`, `/api/settings`, `/api/recycle-bin` | Administration and recovery |
| `/api/reports`, `/api/dashboard`, `/api/search` | Reporting, dashboards, and global search |
| `/api/help-center`, `/api/notifications` | Help center and notifications |
| `/api/health` | Service health check |

## Useful commands

```bash
npm run dev
npm run build
npm run start
npm run addAdmin
npm run resetAdmin
npm run user
npm run migrate:device-api-keys -- --help
```
