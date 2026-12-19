# HRMS API Documentation

Base URL (local default):

```text
http://localhost:5000
```

All custom application endpoints are mounted under `/api`. Better Auth handlers are mounted under `/api/auth/*`.

## Authentication

Session-based authentication is handled by Better Auth (`POST /api/auth/sign-in/email`, `POST /api/auth/sign-out`, etc.). Public registration (`POST /api/auth/sign-up`) is disabled (`403`).

Protected routes validate the active session and account status via `verifyUser`, then enforce `requireRoles(...)` and/or `verifyPermissions([...])` on the server.

## Common HTTP Status Codes

| Status | Meaning |
| --- | --- |
| `200` | Request succeeded |
| `201` | Resource created |
| `400` | Invalid request data |
| `401` | Missing or invalid session |
| `403` | Authenticated but not permitted |
| `404` | Resource or route not found |
| `409` | Conflict with current state |
| `429` | Rate limit exceeded |
| `500` | Server error |

## Health

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API health status |

## Authentication & Profile

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `*` | `/api/auth/*` | Better Auth | Better Auth sign-in, sign-out, session handlers |
| `GET` | `/api/me` | Session (optional) | Get current authenticated user |
| `POST` | `/api/profile/password` | `verifyUser` | Change current user's password |
| `POST` | `/api/setup-admin` | `BOOTSTRAP_TOKEN` + rate limit | One-time first administrator setup |

## Employees

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/employees` | `verifyUser`, `readEmployeeList` | List employees |
| `GET` | `/api/employees/:id` | `verifyUser`, `readEmployee` | Get an employee |
| `GET` | `/api/employees/:id/activity` | `verifyUser`, `readEmployee` | Get employee activity |
| `POST` | `/api/employees` | `verifyUser`, `createEmployee` | Create an employee |
| `PUT` | `/api/employees/me` | `verifyUser` | Update current employee profile |
| `PUT` | `/api/employees/:id` | `verifyUser`, `updateEmployee` | Update an employee |
| `DELETE` | `/api/employees/:id` | `verifyUser`, `deleteEmployee` | Soft-delete an employee |

## Departments & Assignments

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/departments` | `verifyUser`, `readDepartmentList` | List departments |
| `GET` | `/api/departments/recycle_bin` | `verifyUser`, `readDepartment` | List deleted departments |
| `GET` | `/api/departments/:id` | `verifyUser`, `readDepartment` | Get a department |
| `POST` | `/api/departments` | `verifyUser`, `createDepartment` | Create a department |
| `PUT` | `/api/departments/:id` | `verifyUser`, `updateDepartment` | Update a department |
| `DELETE` | `/api/departments/:id` | `verifyUser`, `deleteDepartment` | Delete a department |
| `PATCH` | `/api/departments/:id/restore` | `verifyUser`, `restoreDepartment` | Restore a department |
| `GET` | `/api/department-assign` | `verifyUser`, `readDepartmentAssignList` | List department assignments |
| `GET` | `/api/department-assign/recycle_bin` | `verifyUser`, `readDepartmentAssign` | List deleted assignments |
| `GET` | `/api/department-assign/user/:userId` | `verifyUser`, `readDepartmentAssign` | Get assignments for a user |
| `GET` | `/api/department-assign/department/:deptId` | `verifyUser`, `readDepartmentAssign` | Get users in a department |
| `GET` | `/api/department-assign/:id` | `verifyUser`, `readDepartmentAssign` | Get an assignment |
| `POST` | `/api/department-assign` | `verifyUser`, `assignDepartment` | Create an assignment |
| `POST` | `/api/department-assign/transfer` | `verifyUser`, `transferDepartment` | Transfer an employee |
| `PUT` | `/api/department-assign/:id` | `verifyUser`, `updateDepartmentAssign` | Update an assignment |
| `DELETE` | `/api/department-assign/:id` | `verifyUser`, `deleteDepartmentAssign` | Delete an assignment |
| `PATCH` | `/api/department-assign/:id/restore` | `verifyUser`, `restoreDepartmentAssign` | Restore an assignment |

## Roles

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/roles` | `verifyUser`, `readRoleList` | List roles |
| `GET` | `/api/roles/recycle_bin` | `verifyUser`, `readRole` | List deleted roles |
| `GET` | `/api/roles/:id` | `verifyUser`, `readRole` | Get a role |
| `POST` | `/api/roles` | `verifyUser`, `Admin` + `createRole` | Create a role |
| `PUT` | `/api/roles/:id` | `verifyUser`, `Admin` + `updateRole` | Update a role |
| `DELETE` | `/api/roles/:id` | `verifyUser`, `Admin` + `deleteRole` | Delete a role |
| `PATCH` | `/api/roles/:id/restore` | `verifyUser`, `Admin` + `restoreRole` | Restore a role |

## Attendance, Holidays & Shifts

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `POST` | `/api/attendance/device-punch` | Device API key + rate limit | Ingest hardware device punch |
| `POST` | `/api/attendance/hardware-webhook` | Device API key + rate limit | Hardware punch webhook alias |
| `GET` | `/api/attendance/today` | `verifyUser` | Get today's attendance |
| `GET` | `/api/attendance/history` | `verifyUser` | Get attendance history |
| `GET` | `/api/attendance/devices` | `verifyUser`, `Admin` / `HR` | List attendance devices |
| `GET` | `/api/attendance/roster` | `verifyUser`, `Admin` / `HR` | Get company attendance roster |
| `POST` | `/api/attendance/live-punch` | `verifyUser` | Submit a web-portal punch (`CHECK_IN`, `CHECK_OUT`, `BREAK_START`, `BREAK_END`) |
| `POST` | `/api/attendance/correction-request` | `verifyUser` | Submit a time correction request |
| `GET` | `/api/holidays` | `verifyUser`, `readHolidayList` | List holidays |
| `GET` | `/api/holidays/:id` | `verifyUser`, `readHoliday` | Get a holiday |
| `POST` | `/api/holidays` | `verifyUser`, `createHoliday` | Create a holiday |
| `POST` | `/api/holidays/many` | `verifyUser`, `createHoliday` | Create multiple holidays |
| `PUT` | `/api/holidays/:id` | `verifyUser`, `updateHoliday` | Update a holiday |
| `DELETE` | `/api/holidays/:id` | `verifyUser`, `deleteHoliday` | Delete a holiday |
| `GET` | `/api/shifts` | `verifyUser`, `readShift` | List shifts |
| `GET` | `/api/shifts/recycle-bin` | `verifyUser`, `readShift` | List deleted shifts |
| `GET` | `/api/shifts/:id` | `verifyUser`, `readShift` | Get a shift |
| `POST` | `/api/shifts` | `verifyUser`, `createShift` | Create a shift |
| `POST` | `/api/shifts/many` | `verifyUser`, `createShift` | Create multiple shifts |
| `PUT` | `/api/shifts/:id` | `verifyUser`, `updateShift` | Update a shift |
| `PATCH` | `/api/shifts/:id/restore` | `verifyUser`, `restoreShift` | Restore a shift |
| `DELETE` | `/api/shifts/:id` | `verifyUser`, `deleteShift` | Delete a shift |

## Leave & Tasks

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/leave/policy` | `verifyUser` | Read active leave policy |
| `PUT` | `/api/leave/policy` | `verifyUser`, `manageLeaveBalance` | Update leave policy |
| `GET` | `/api/leave/balances` | `verifyUser` | Get current user's leave balances |
| `GET` | `/api/leave/my-requests` | `verifyUser` | Get current user's leave requests |
| `GET` | `/api/leave/work-schedule` | `verifyUser` | Get current user's weekly-off schedule |
| `POST` | `/api/leave/apply` | `verifyUser` | Submit a leave request |
| `GET` | `/api/leave/all` | `verifyUser`, `Admin` / `HR` | List all leave requests |
| `GET` | `/api/tasks/metrics` | `verifyUser` | Get task metrics |
| `GET` | `/api/tasks` | `verifyUser` | List tasks |
| `POST` | `/api/tasks` | `verifyUser` | Create a task |
| `PATCH` | `/api/tasks/:id/toggle` | `verifyUser` | Toggle task completion |
| `DELETE` | `/api/tasks/:id` | `verifyUser` | Delete a task |

## Payroll & Payslips

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/payroll/my-payslips`, `/api/payslip/my-payslips` | `verifyUser` | Get current user's payslips |
| `GET` | `/api/payroll/period/:periodKey`, `/api/payslip/period/:periodKey` | `verifyUser` | Get payslip by period key |
| `POST` | `/api/payroll/inquiry`, `/api/payslip/inquiry` | `verifyUser` | Submit a payroll inquiry |
| `GET` | `/api/payroll/admin/all`, `/api/payslip/admin/all` | `verifyUser`, `Admin` / `HR` | List payroll records for administrators |

## Assets

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/assets` | `verifyUser`, `readAssetList` | List assets |
| `GET` | `/api/assets/recycle_bin` | `verifyUser`, `readAsset` | List deleted assets |
| `GET` | `/api/assets/my-assets` | `verifyUser`, `readAsset` | List current user's active assignments |
| `GET` | `/api/assets/assignments` | `verifyUser`, `readAssetList` | List all assignments |
| `POST` | `/api/assets/assign` | `verifyUser`, `assignAsset` | Assign an asset |
| `PATCH` | `/api/assets/assignments/:id/return` | `verifyUser`, `assignAsset` | Return an assigned asset |
| `PUT` | `/api/assets/assignments/:id` | `verifyUser`, `assignAsset` | Update an assignment |
| `DELETE` | `/api/assets/assignments/:id` | `verifyUser`, `assignAsset` | Delete an assignment |
| `GET` | `/api/assets/:id` | `verifyUser`, `readAsset` | Get an asset |
| `POST` | `/api/assets` | `verifyUser`, `createAsset` | Create an asset |
| `PUT` | `/api/assets/:id` | `verifyUser`, `updateAsset` | Update an asset |
| `DELETE` | `/api/assets/:id` | `verifyUser`, `deleteAsset` | Delete an asset |
| `PATCH` | `/api/assets/:id/restore` | `verifyUser`, `restoreAsset` | Restore an asset |

## Administration, Lifecycle, Support & Reporting

| Method | Endpoint | Auth / Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/settings/system` | `verifyUser` | Get system settings |
| `PUT` | `/api/settings/system` | `verifyUser`, `Admin` | Update system settings |
| `GET` | `/api/settings/user` | `verifyUser` | Get current user's settings |
| `PUT` | `/api/settings/user` | `verifyUser` | Update current user's settings |
| `POST` | `/api/resignations` | `verifyUser` | Submit a resignation |
| `GET` | `/api/resignations/my` | `verifyUser` | Get current user's resignations |
| `GET` | `/api/resignations` | `verifyUser`, `Admin` / `HR` | List resignations |
| `PATCH` | `/api/resignations/:id/status` | `verifyUser`, `Admin` / `HR` | Update resignation status |
| `PATCH` | `/api/resignations/:id/withdraw` | `verifyUser` | Withdraw own resignation |
| `GET` | `/api/offboarding` | `verifyUser`, `Admin` / `HR` | List offboarding records |
| `POST` | `/api/offboarding` | `verifyUser`, `Admin` / `HR` | Create an offboarding record |
| `PATCH` | `/api/offboarding/:id/checklist` | `verifyUser`, `Admin` / `HR` | Update offboarding checklist |
| `GET` | `/api/review-queue` | `verifyUser`, `Admin` / `HR` | List pending review items |
| `POST` | `/api/review-queue/:type/:id/process` | `verifyUser`, `Admin` / `HR` | Approve/reject/cancel a review item |
| `DELETE` | `/api/review-queue/:type/:id` | `verifyUser`, `Admin` / `HR` | Delete a review item |
| `POST` | `/api/help-center/tickets` | `verifyUser` | Create a support ticket |
| `GET` | `/api/help-center/tickets/my` | `verifyUser` | Get current user's tickets |
| `GET` | `/api/help-center/tickets` | `verifyUser`, `Admin` / `HR` | List support tickets |
| `PATCH` | `/api/help-center/tickets/:id/status` | `verifyUser`, `Admin` / `HR` | Update ticket status |
| `GET` | `/api/reports/summary` | `verifyUser`, `Admin` / `HR` | Get reports summary |
| `GET` | `/api/dashboard/employee-metrics` | `verifyUser` | Get employee dashboard metrics |
| `GET` | `/api/search?q=<term>` | `verifyUser` | Global search |
| `GET` | `/api/notifications` | `verifyUser` | List notifications |
| `PATCH` | `/api/notifications/read` | `verifyUser` | Mark all notifications read |
| `PATCH` | `/api/notifications/read/:notificationId` | `verifyUser` | Mark one notification read |
| `GET` | `/api/audit-logs` | `verifyUser`, `Admin` | List audit log entries |
| `GET` | `/api/audit-logs/:id` | `verifyUser`, `Admin` | Get an audit log entry |
| `GET` | `/api/recycle-bin` | `verifyUser`, `Admin` | List recycle-bin items |
| `POST` | `/api/recycle-bin/:type/:id/restore` | `verifyUser`, `Admin` | Restore a deleted item |
| `DELETE` | `/api/recycle-bin/:type/:id` | `verifyUser`, `Admin` | Permanently delete an item |
