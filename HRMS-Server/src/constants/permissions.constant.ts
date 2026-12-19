export const PERMISSION_GROUPS = {
  Employees: [
    'readEmployeeList',
    'readEmployee',
    'createEmployee',
    'updateEmployee',
    'deleteEmployee'
  ],
  Roles: [
    'readRoleList',
    'readRole',
    'createRole',
    'updateRole',
    'deleteRole',
    'restoreRole'
  ],
  Departments: [
    'readDepartmentList',
    'readDepartment',
    'createDepartment',
    'updateDepartment',
    'deleteDepartment',
    'restoreDepartment'
  ],
  Assets: [
    'readAssetList',
    'assignAsset',
    'createAsset',
    'readAsset',
    'updateAsset',
    'deleteAsset',
    'restoreAsset'
  ],
  Holidays: [
    'readHolidayList',
    'readHoliday',
    'createHoliday',
    'updateHoliday',
    'deleteHoliday',
    'restoreHoliday'
  ],
  'Department Assignments': [
    'assignDepartment',
    'transferDepartment',
    'readDepartmentAssignList',
    'readDepartmentAssign',
    'updateDepartmentAssign',
    'deleteDepartmentAssign',
    'restoreDepartmentAssign'
  ],
  Shifts: [
    'readShift',
    'createShift',
    'updateShift',
    'deleteShift',
    'restoreShift'
  ],
  'Leave policy': [
    'manageLeaveBalance'
  ]
} as const

export type PermissionKey =
  (typeof PERMISSION_GROUPS)[keyof typeof PERMISSION_GROUPS][number]

export const PERMISSIONS_LIST = Object.values(PERMISSION_GROUPS).flat() as PermissionKey[]

export const ADMIN_ROLE_REQUIRED_PERMISSIONS = [
  'readRoleList',
  'readRole',
  'createRole',
  'updateRole',
  'manageLeaveBalance'
] as const satisfies readonly PermissionKey[]

const requiredAdminPermissions = new Set<string>(
  ADMIN_ROLE_REQUIRED_PERMISSIONS
)

export type PermissionsMap = Record<PermissionKey, boolean>

export const normalizeRolePermissions = (
  permissions: Partial<Record<PermissionKey, unknown>> | null | undefined,
  roleName?: string
): PermissionsMap =>
  Object.fromEntries(
    PERMISSIONS_LIST.map(permission => [
      permission,
      roleName === 'Admin' && requiredAdminPermissions.has(permission)
        ? true
        : permissions?.[permission] === true
    ])
  ) as PermissionsMap
