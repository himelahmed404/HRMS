# Role-Based Access Control (RBAC)

HRMS combines named system roles with permission flags. Authentication identifies the user; the API then loads the user's role and checks each protected route. Client-side navigation and page guards improve UX, but server authorization remains authoritative.

## System roles

| Role | Intended use | Typical access |
| --- | --- | --- |
| **Admin** | System and organization administration | Manage employees, roles, departments, shifts, assets, holidays, settings, and organization-wide review workflows, subject to the role's permissions |
| **HR** | Human-resources operations | Employee and operational workflows, leave management, attendance, payroll, reports, and review queue |
| **Employee** | Self-service | Own profile and work information, attendance, leave requests/history, tasks, payslips, and resignation workflows |

These are reserved system role names. Custom roles can be created for other access profiles. A user's role is assigned through employee administration or the Admin provisioning command.

## Permission groups

The role editor exposes the following permission groups:

- **Employees:** `readEmployeeList`, `readEmployee`, `createEmployee`, `updateEmployee`, `deleteEmployee`
- **Roles:** `readRoleList`, `readRole`, `createRole`, `updateRole`, `deleteRole`, `restoreRole`
- **Departments:** `readDepartmentList`, `readDepartment`, `createDepartment`, `updateDepartment`, `deleteDepartment`, `restoreDepartment`
- **Assets:** `readAssetList`, `assignAsset`, `createAsset`, `readAsset`, `updateAsset`, `deleteAsset`, `restoreAsset`
- **Holidays:** `readHolidayList`, `readHoliday`, `createHoliday`, `updateHoliday`, `deleteHoliday`, `restoreHoliday`
- **Department Assignments:** `assignDepartment`, `transferDepartment`, `readDepartmentAssignList`, `readDepartmentAssign`, `updateDepartmentAssign`, `deleteDepartmentAssign`, `restoreDepartmentAssign`
- **Shifts:** `readShift`, `createShift`, `updateShift`, `deleteShift`, `restoreShift`
- **Leave policy:** `manageLeaveBalance`

The permission catalogue is defined by the server; clients cannot introduce arbitrary permission keys.

## Default role behavior

When system roles are initialized, Admin receives the supported permissions, HR receives the supported operational permissions except role/system-settings/recycle-bin permissions, and Employee receives a limited set of self-service read permissions. Admin's role-management permissions and `manageLeaveBalance` are required and remain enabled to reduce lockout risk.

The `npm run addAdmin` command creates the `Admin` role with the current permission catalogue when it does not already exist. Existing role settings are not silently overwritten. First-time role initialization may create the default HR and Employee roles when an Admin loads the role list.

## Important route-level rules

- Role creation, update, deletion, and restore are Admin-only and also check the corresponding role permission.
- Leave-policy updates require `manageLeaveBalance`; the API only allows Admin or HR to retrieve organization-wide leave requests.
- The review queue and review actions are restricted to Admin and HR.
- Some self-service operations require only authentication and scope records to the current user.
- Custom APIs are mounted under `/api`; route code and server permission middleware define the exact access rule for each operation.

See [LEAVE-MANAGEMENT.md](LEAVE-MANAGEMENT.md) for leave-specific access and workflow behavior. When changing authorization, update both route checks and any related permission catalogue/defaults; never rely only on frontend visibility.
