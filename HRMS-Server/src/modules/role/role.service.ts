import type { Types } from 'mongoose'
import Role from './role.model.js'
import type { RoleInterface } from './role.interface.js'
import { PERMISSIONS_LIST } from '../../constants/permissions.constant.js'
import { SYSTEM_ROLES } from '../../constants/roles.constant.js'
import User from '../auth/user.model.js'

type AuthorizationRole = {
  status?: string
  permissions?: RoleInterface['permissions']
}

// Keep role reads off the hot path while limiting stale permissions to one minute.
const ROLE_AUTHORIZATION_CACHE_TTL_MS = 60_000
const roleAuthorizationCache = new Map<
  string,
  { expiresAt: number; role: AuthorizationRole | null }
>()

export const invalidateRoleAuthorizationCache = () => {
  roleAuthorizationCache.clear()
}

export const getRoleAuthorizationData = async (
  name: string
): Promise<AuthorizationRole | null> => {
  const cached = roleAuthorizationCache.get(name)
  if (cached && cached.expiresAt > Date.now()) return cached.role

  const role = await Role.findOne({ name, isDeleted: false })
    .select('status permissions')
    .lean<AuthorizationRole>()
  if (roleAuthorizationCache.size >= 500) {
    for (const [cachedName, cachedRole] of roleAuthorizationCache) {
      if (cachedRole.expiresAt <= Date.now()) {
        roleAuthorizationCache.delete(cachedName)
      }
    }
    if (roleAuthorizationCache.size >= 500) {
      roleAuthorizationCache.clear()
    }
  }
  roleAuthorizationCache.set(name, {
    role,
    expiresAt: Date.now() + ROLE_AUTHORIZATION_CACHE_TTL_MS
  })
  return role
}

const buildPermissions = (allowed: readonly string[]) =>
  Object.fromEntries(allowed.map(key => [key, true]))

const ensureDefaultRoles = async () => {
  const adminUser = await User.findOne({
    role: 'Admin',
    status: 'active',
    isDeleted: { $ne: true }
  }).select('_id').lean<{ _id: Types.ObjectId }>()
  if (!adminUser) return

  const existingRoles = await Role.find({
    name: { $in: SYSTEM_ROLES },
    isDeleted: false
  }).select('name').lean()
  const existingNames = new Set(existingRoles.map(role => role.name))

  const hrPermissions = PERMISSIONS_LIST.filter(
    p =>
      !p.includes('Role') &&
      !p.includes('SystemSettings') &&
      !p.includes('RecycleBin')
  )

  const employeePermissions = [
    'readEmployee',
    'readDepartment',
    'readAsset',
    'readLeave',
    'createLeave',
    'readAttendance',
    'readShift',
    'readHoliday',
    'readPayslip'
  ].filter(p => (PERMISSIONS_LIST as readonly string[]).includes(p))

  const defaultRoles = [
    {
      name: 'Admin',
      description:
        'Configurable administrator permissions; role administration stays enabled to prevent lockout',
      permissions: buildPermissions(PERMISSIONS_LIST),
      status: 'active',
      createdBy: adminUser._id
    },
    {
      name: 'HR',
      description:
        'Employees, attendance, shifts and holidays, leave, payslips, assets, reports',
      permissions: buildPermissions(hrPermissions),
      status: 'active',
      createdBy: adminUser._id
    },
    {
      name: 'Employee',
      description:
        'View only: own profile, attendance, leave balance and history, payslips and assets; change own password',
      permissions: buildPermissions(employeePermissions),
      status: 'active',
      createdBy: adminUser._id
    }
  ].filter(role => !existingNames.has(role.name))

  if (defaultRoles.length > 0) {
    await Role.insertMany(defaultRoles)
    invalidateRoleAuthorizationCache()
  }
}

export const getAllRolesService = async (limit: number, skip: number) => {
  await ensureDefaultRoles()
  return await Role.find().limit(limit).skip(skip)
}

export const getRoleByIdService = async (roleId: string) => {
  return await Role.findById(roleId).setOptions({
    includeDeleted: true
  })
}

export const getRoleRecycleBinService = async (
  limit: number,
  skip: number
) => {
  return await Role.find({ isDeleted: true })
    .setOptions({ includeDeleted: true })
    .limit(limit)
    .skip(skip)
}

export const findRoleByNameService = async (name: string) => {
  return await Role.findOne({ name })
}

export const createRoleService = async (roleData: {
  name: string
  description?: string
  permissions?: RoleInterface['permissions']
  createdBy?: any
}) => {
  const role = await Role.create(roleData)
  invalidateRoleAuthorizationCache()
  return role
}

export const updateRoleService = async (
  roleId: string,
  updateData: Record<string, any>
) => {
  const role = await Role.findByIdAndUpdate(
    roleId,
    { $set: updateData },
    {
      new: true,
      runValidators: true
    }
  )
  invalidateRoleAuthorizationCache()
  return role
}

export const deleteRoleService = async (roleId: string, userId?: any) => {
  const role = await Role.findByIdAndUpdate(
    roleId,
    { isDeleted: true, deletedAt: new Date(), deletedBy: userId },
    { new: true }
  )
  invalidateRoleAuthorizationCache()
  return role
}

export const restoreRoleService = async (roleId: string, userId?: any) => {
  const role = await Role.findByIdAndUpdate(
    roleId,
    {
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      updatedBy: userId
    },
    { new: true, includeDeleted: true }
  )
  invalidateRoleAuthorizationCache()
  return role
}

export const roleService = {
  getAllRoles: getAllRolesService,
  getRoleById: getRoleByIdService,
  getRoleRecycleBin: getRoleRecycleBinService,
  findRoleByName: findRoleByNameService,
  createRole: createRoleService,
  updateRole: updateRoleService,
  deleteRole: deleteRoleService,
  restoreRole: restoreRoleService
}

export default roleService
