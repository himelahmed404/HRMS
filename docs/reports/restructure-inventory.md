# HRMS Monorepo Restructure Inventory (Phase 0)

Generated from `git ls-files` (315 tracked files) and reference greps across `HRMS-Server/src`, `HRMS-Ui/src`, `package.json`, and `docs`.

## 1. Committed Build Output Check (`git ls-files`)

- `dist/`: **0** tracked files
- `.next/`: **0** tracked files
- `next-env.d.ts`: **0** tracked files
- `*.tsbuildinfo`: **0** tracked files

> **Note (User Action for later):** `HRMS-Server/node_modules/` exists on disk. After the restructure, delete `HRMS-Server/node_modules` and root `node_modules`, then run `npm install` once at the root so workspaces hoist cleanly.

---

## 2. Phase 1 — Deletion & Cleanup Candidates

| File / Folder | Action | References Found | Reason / Status |
| --- | --- | ---: | --- |
| `HRMS-Ui/src/components/PortalAuthGuard.tsx` | **Delete (SAFE)** | 0 | Thin re-export shim of `components/guards/PortalAuthGuard.tsx` |
| `HRMS-Ui/src/app/(portal)/time-off/page.tsx` | **Delete + Redirect (SAFE)** | 0 | Only redirects to `/leave-request`; move to `redirects()` in `next.config.ts` |
| `HRMS-Ui/src/app/reset/reset-password/page.tsx` | **Delete (SAFE)** | 0 | Self-service password reset unavailable; unreferenced |
| `HRMS-Ui/src/app/reset/verification/page.tsx` | **Delete (SAFE)** | 0 | Self-service verification unavailable; unreferenced |
| `HRMS-Ui/src/components/modules/admin/RecycleBinManager.tsx` | **Delete (SAFE)** | 0 | Unused duplicate; `RecycleBinClient.tsx` is used by `admin/recycle-bin/page.tsx` |
| `HRMS-Ui/src/components/modules/admin/SystemSettingsManager.tsx` | **Delete (SAFE)** | 0 | Unused duplicate; `SystemSettingsClient.tsx` is used by `system-settings/page.tsx` |
| `.agents/skills/security-performance-fix/SKILL.md` | **Delete (SAFE)** | — | Untracked duplicate of `.github/skills/security-performance-fix/SKILL.md` (identical lines, CRLF vs LF) |
| `HRMS-Ui/src/components/modules/dashboard/DashboardOverview.tsx` | **Keep** | 2 | Imported by `HRMS-Ui/src/app/(portal)/dashboard/page.tsx` |
| `HRMS-Ui/src/components/modules/attendance/AttendanceOverview.tsx` | **Keep** | 2 | Imported by `HRMS-Ui/src/app/(portal)/attendance/page.tsx` |
| `HRMS-Server/src/middlewares/index.ts` | **Keep (for now)** | 2 | Imported by `holiday.route.ts` and `shift.route.ts` |
| `HRMS-Server/package.json` (`"main": "src/index.ts"`) / root `package.json` (`"main": "index.js"`) | **Clean** | 1 | Update root `package.json` workspace scripts to `-w HRMS-Server` / `-w HRMS-Ui` |

---

## 3. Phase 2 — Docs & Root Files Consolidation

| Old Path | New Path | Reason |
| --- | --- | --- |
| `CHANGELOG-FIXES.md` + `FIXES-LOG.md` | `docs/CHANGELOG.md` | Merge duplicate fix logs into one changelog |
| `SECURITY-REVIEW.md` | `docs/reports/SECURITY-REVIEW.md` | Standardize report location |
| `UI-UX-REVIEW.md` | `docs/reports/UI-UX-REVIEW.md` | Standardize report location |
| `PERFORMANCE-REVIEW.md` | `docs/reports/PERFORMANCE-REVIEW.md` | Standardize report location |
| `HRMS-Server/doc/security-regression-checks.md` | `docs/security/security-regression-checks.md` | Consolidate security docs |
| `HRMS-Server/doc/API-documentation.md` | `docs/api/API-documentation.md` | Consolidate & populate from route files |
| `backend/doc/API-documentation.md` | *(Delete tracked entry)* | Already deleted in working tree; obsolete path |
| `docs/safin.md` | *(Delete tracked entry)* | Already deleted in working tree; obsolete path |
| `HRMS-Server/DOCS/Wasib/*` (5 `.txt` notes) | `docs/notes/` or **Needs decision** | Dated personal dev notes (`06 Nov 2026.txt`, etc.) |
| `HRMS-Server/API_TEST/HRMS/*` (54 `.yml` files) | `docs/api/collections/` | Consolidate Bruno/OpenCollection API test files |

---

## 4. Phase 3 — Server Structure (`HRMS-Server/src`)

| Old Path | New Path | Refs | Reason |
| --- | --- | ---: | --- |
| `src/routecontroller.ts` | `src/routes/index.ts` | 1 | Standard router entry |
| `src/utility/*` | `src/utils/*` | Multiple | Standard naming (`utils`) |
| `src/module/*` | `src/modules/*` | Multiple | Standard plural naming (`modules`) |
| `src/module/shiftHoliday/holiday/*` | `src/modules/holiday/*` | 1 | Flatten unrelated grouping |
| `src/module/shiftHoliday/shift/*` | `src/modules/shift/*` | 1 | Flatten unrelated grouping |
| `src/module/attendance/device.model.ts`, `device-key.util.ts` | `src/modules/attendance/device/*` | Multiple | Group device sub-module |

---

## 5. Phase 4 — UI Structure (`HRMS-Ui/src`)

| Old Path | New Path | Notes |
| --- | --- | --- |
| `src/components/common/*` (6 files) | `src/components/ui/*` | 22 import references across `HRMS-Ui/src`; add `components/ui/index.ts` |
| `src/context/LanguageContext.tsx` | `src/context/LanguageContext.tsx` + `src/locales/{en,bn}.ts` | Split dictionary & lazy-load Bangla |
| `src/components/modules/employees/EmployeeTable.tsx` (1463 lines) | `src/components/modules/employees/EmployeeTable/{index.tsx,...}` | Split >600-line component |
| `src/components/modules/leave/EmployeeLeaveRequestView.tsx` (982 lines) | `src/components/modules/leave/EmployeeLeaveRequestView/{index.tsx,...}` | Split >600-line component |
| `src/components/modules/assets/AssetTable.tsx` (598 lines) | `src/components/modules/assets/AssetTable/{index.tsx,...}` | Split ~600-line component |

---

## 6. Needs Decision

1. **`HRMS-Server/src/index.ts`**: Has 0 code importers; only referenced by `"main": "src/index.ts"` in `HRMS-Server/package.json`. Keep as entry re-export or remove and point `"main"` to `dist/server.js`?
2. **`HRMS-Server/DOCS/Wasib/*.txt`** (5 dated `.txt` files): Archive under `docs/notes/` or delete as old scratch notes?
3. **`seed-users-credentials.txt`** (tracked? check): Keep ignored in `.gitignore` and remove from repo if tracked, or leave as-is?
4. **Already-deleted tracked files** (`backend/doc/API-documentation.md`, `docs/safin.md`): Confirm staging their removal in Phase 2.
