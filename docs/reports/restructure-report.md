# HRMS Monorepo Restructure Report

## Phase 2 — Docs, Root Files & Repo Standards

- **API Collections location:** Moved `HRMS-Server/API_TEST/HRMS/*` to `docs/api/collections/`.
- **Deleted tracked obsoletes (recovered first):**
  - `backend/doc/API-documentation.md` → recovered & updated into `docs/api/API-documentation.md`
  - `docs/safin.md` → recovered into `docs/modules/employee-module.md`
  - `HRMS-Server/doc/API-documentation.md` → consolidated into `docs/api/API-documentation.md`
  - `CHANGELOG-FIXES.md` + `FIXES-LOG.md` → merged into `docs/CHANGELOG.md` and originals removed

### File Mapping Table (Phase 2)

| Old Path | New Path | Action |
| --- | --- | --- |
| `HRMS-Server/DOCS/Wasib/17 Oct 2026.txt` | `docs/notes/2026-10-17-error-handler-and-qol.txt` | `git mv` |
| `HRMS-Server/DOCS/Wasib/18 Oct 2026.txt` | `docs/notes/2026-10-18-permission-control.txt` | `git mv` |
| `HRMS-Server/DOCS/Wasib/21 Oct 2026.txt` | `docs/notes/2026-10-21-holiday-module.txt` | `git mv` |
| `HRMS-Server/DOCS/Wasib/06 Nov 2026.txt` | `docs/notes/2026-11-06-user-creation-script.txt` | `git mv` |
| `HRMS-Server/DOCS/Wasib/08 Nov 2026.txt` | `docs/notes/2026-11-08-frontend-page-titles.txt` | `git mv` |
| `HRMS-Server/API_TEST/HRMS/*` (54 files) | `docs/api/collections/*` | `git mv` |
| `HRMS-Server/doc/security-regression-checks.md` | `docs/security/security-regression-checks.md` | Moved |
| `SECURITY-REVIEW.md` | `docs/reports/SECURITY-REVIEW.md` | Moved |
| `UI-UX-REVIEW.md` | `docs/reports/UI-UX-REVIEW.md` | Moved |
| `PERFORMANCE-REVIEW.md` | `docs/reports/PERFORMANCE-REVIEW.md` | Moved |
| `docs/safin.md` | `docs/modules/employee-module.md` | Recovered & renamed by topic |
| `backend/doc/API-documentation.md` + `HRMS-Server/doc/API-documentation.md` | `docs/api/API-documentation.md` | Recovered & updated from route files |
| `CHANGELOG-FIXES.md` + `FIXES-LOG.md` | `docs/CHANGELOG.md` | Merged & originals deleted |
| *(New)* | `docs/README.md`, `.editorconfig`, `.gitattributes`, `.nvmrc`, `HRMS-Server/.env.example`, `HRMS-Ui/.env.example`, `.github/copilot-instructions.md`, `.github/workflows/ci.yml` | Added |

---

## Phase 3 — Server Structure (`HRMS-Server`)

All sub-steps committed individually with `npx tsc --noEmit -p HRMS-Server/tsconfig.json` passing (0 errors):

- **3a (`aec0b1b`):** `src/routecontroller.ts` → `src/routes/index.ts`
- **3b (`d497d59`):** `src/utility/` → `src/utils/`
- **3c (`137837a`):** `src/module/` → `src/modules/`
- **3d (`68fdd36`):** Flattened `src/modules/shiftHoliday/{holiday,shift}` → `src/modules/{holiday,shift}`
- **3e (`c38a98e`):** Grouped `src/modules/attendance/{device.model.ts,device-key.util.ts}` → `src/modules/attendance/device/`

### File Mapping Table (Phase 3)

| Old Path | New Path | Commit |
| --- | --- | --- |
| `HRMS-Server/src/routecontroller.ts` | `HRMS-Server/src/routes/index.ts` | `aec0b1b` |
| `HRMS-Server/src/utility/*` (8 files) | `HRMS-Server/src/utils/*` | `d497d59` |
| `HRMS-Server/src/module/*` (all feature modules) | `HRMS-Server/src/modules/*` | `137837a` |
| `HRMS-Server/src/modules/shiftHoliday/holiday/*` (4 files) | `HRMS-Server/src/modules/holiday/*` | `68fdd36` |
| `HRMS-Server/src/modules/shiftHoliday/shift/*` (4 files) | `HRMS-Server/src/modules/shift/*` | `68fdd36` |
| `HRMS-Server/src/modules/attendance/device.model.ts` | `HRMS-Server/src/modules/attendance/device/device.model.ts` | `c38a98e` |
| `HRMS-Server/src/modules/attendance/device-key.util.ts` | `HRMS-Server/src/modules/attendance/device/device-key.util.ts` | `c38a98e` |

---

## Phase 4 — UI Structure (`HRMS-Ui`)

- **4a (`e5f0154`):** Renamed `src/components/common/` → `src/components/ui/`, updated all imports, and added `src/components/ui/index.ts`.
- **4b (`12ba587`):** Extracted Bangla translation dictionary from `src/context/LanguageContext.tsx` into `src/locales/bn.ts` (static import, `t()` and `localStorage` key unchanged).
- **4c (`67e7ec2`):** Split `src/components/modules/employees/EmployeeTable.tsx` into `EmployeeTable/{index.tsx, EmployeeRow.tsx, EmployeeFilters.tsx, EmployeeForm.tsx}`.
- **4d (Naming check):** All components are `PascalCase.tsx`, hooks are `useXxx.ts`, types are `xxx.types.ts`. Only `src/services/api.client.ts` does not match `xxx.service.ts` (shared HTTP client with >3 importers; kept as-is).
- **4e (Circular import check):** 0 circular imports between `services/`, `context/`, and `hooks/` (only one-way `TaskContext.tsx` → `task.service.ts`).
- **Follow-up (not split in Phase 4):** `EmployeeLeaveRequestView.tsx` (982 lines) and `AssetTable.tsx` (598 lines) remain candidates for future splitting.

### File Mapping Table (Phase 4)

| Old Path | New Path | Commit |
| --- | --- | --- |
| `HRMS-Ui/src/components/common/*` (6 files) | `HRMS-Ui/src/components/ui/*` + `index.ts` | `e5f0154` |
| `HRMS-Ui/src/context/LanguageContext.tsx` (dictionary) | `HRMS-Ui/src/locales/bn.ts` | `12ba587` |
| `HRMS-Ui/src/components/modules/employees/EmployeeTable.tsx` | `HRMS-Ui/src/components/modules/employees/EmployeeTable/{index.tsx,EmployeeRow.tsx,EmployeeFilters.tsx,EmployeeForm.tsx}` | `67e7ec2` |

---

## Phase 5 — Final Summary & Verification

### Commit History (All Phases)

- **Phase 1:** `c3ac400` (`chore: remove generated output and dead/duplicate files`)
- **Phase 2:** `2ffe30f` (`docs: consolidate documentation and add repo standards`), `5bf9555` (`docs: fix phase 2 leftovers`)
- **Phase 3 (`pre-phase3..a478368`):** `aec0b1b` (3a), `d497d59` (3b), `137837a` (3c), `68fdd36` (3d), `c38a98e` (3e), `a478368` (mapping)
- **Phase 4 (`pre-phase4..68c3fa6`):** `e5f0154` (4a), `12ba587` (4b), `67e7ec2` (4c), `4cc0fc9` (mapping), `f6d7884` (layout docs), `68c3fa6` (leftover unused imports)

### Needs User Action

1. **Reinstall hoisted workspace dependencies:** Delete `HRMS-Server/node_modules` and root `node_modules`, then run `npm install` once at the repository root.
2. **Review uncommitted security/UX pass files:** `git status` still contains modified and untracked files from the earlier security/UX pass (`HRMS-Ui/src/...`, `docker/`, `.dockerignore`, `HRMS-Server/package.json`, `.gitignore`, etc.). Review and commit them separately when ready.
3. **Check CI/CD or Docker paths:** Verify `docker/` Dockerfiles and Compose configs if any reference old paths (`dist/`, `HRMS-Server/doc`, etc.).
4. **Decide on `HRMS-Server/src/index.ts`:** Kept as requested (`0` code importers; only referenced by `HRMS-Server/package.json` `"main"`).

### Not Verified

- No runtime build (`npm run build`, `next build`), dev server (`npm run dev`), database migration, or seeder was executed.
- Verification was limited to `npx tsc --noEmit` (0 errors in both `HRMS-Server` and `HRMS-Ui`), `npx eslint` (`HRMS-Ui/src`: 58 pre-existing errors, 18 pre-existing warnings), and `git grep` (0 leftover hits in code and live docs).

### Follow-Up

- Split large UI components: `HRMS-Ui/src/components/modules/leave/EmployeeLeaveRequestView.tsx` (982 lines) and `HRMS-Ui/src/components/modules/assets/AssetTable.tsx` (598 lines).
- Optionally lazy-load `HRMS-Ui/src/locales/bn.ts` if bundle splitting is desired later.
- Resolve the 58 pre-existing ESLint errors (`react-hooks/set-state-in-effect` and `@typescript-eslint/no-explicit-any`) and 18 warnings across `HRMS-Ui/src/`.
