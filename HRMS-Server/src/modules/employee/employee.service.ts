import mongoose from 'mongoose'
import type { Document } from 'mongodb'
import { randomUUID } from 'node:crypto'
import User from '../auth/user.model.js'
import Attendance from '../attendance/attendance.model.js'
import { LeaveRequest } from '../leave/leave.model.js'
import { leaveService } from '../leave/leave.service.js'
import { Task } from '../task/task.model.js'
import { auth, authMongoClient } from '../../config/auth.config.js'
import Role from '../role/role.model.js'
import { SYSTEM_ROLES } from '../../constants/roles.constant.js'
import DepartmentAssign from '../departmentAssign/departmentAssign.model.js'
import {
  assignDepartmentService,
  transferDepartmentService
} from '../departmentAssign/departmentAssign.service.js'
import Shift from '../shift/shift.model.js'
import auditLogService from '../auditLog/auditLog.service.js'
import type {
  CreateEmployeeDTO,
  UpdateEmployeeDTO,
  EmployeeQueryOptions
} from './employee.interface.js'
import { getDateKey } from '../../utils/date.util.js'
import { escapeRegex } from '../../utils/query.util.js'

interface EmployeeUserFields {
  _id: mongoose.Types.ObjectId
  name?: string
  email: string
  role?: string
  status?: string
  shift?: mongoose.Types.ObjectId | null
  createdAt?: Date
}

type EmployeeUserDocument = mongoose.HydratedDocument<EmployeeUserFields>

const employeeError = (message: string, statusCode: number) => {
  const error = new Error(message) as Error & { statusCode: number }
  error.statusCode = statusCode
  return error
}

const isAssignableRole = async (role: string) =>
  SYSTEM_ROLES.includes(role as (typeof SYSTEM_ROLES)[number]) ||
  Boolean(await Role.exists({ name: role, status: 'active', isDeleted: false }))

const removeFailedSignup = async (userId: mongoose.Types.ObjectId) => {
  const id = userId.toString()
  const userIds = { $in: [id, userId] }
  await Promise.all([
    authMongoClient.db().collection('account').deleteMany({ userId: userIds }),
    authMongoClient.db().collection('session').deleteMany({ userId: userIds })
  ])
  await User.deleteOne({ _id: userId })
}

const revokeUserSessions = async (userId: mongoose.Types.ObjectId) => {
  const id = userId.toString()
  await authMongoClient.db().collection('session').deleteMany({
    userId: { $in: [id, userId] }
  })
}

const acquireAdminMutationLock = async () => {
  const locks = authMongoClient.db().collection<
    Document & { _id: string; token: string; expiresAt?: Date }
  >('system_locks')
  const token = randomUUID()
  try {
    await locks.findOneAndUpdate(
      {
        _id: 'active-admin-mutation',
        $or: [{ expiresAt: { $lte: new Date() } }, { expiresAt: { $exists: false } }]
      },
      {
        $set: { token, expiresAt: new Date(Date.now() + 2 * 60 * 1000) }
      },
      { upsert: true, returnDocument: 'after' }
    )
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw employeeError('Another administrator change is in progress. Try again shortly.', 409)
    }
    throw error
  }

  return async () => {
    await locks.deleteOne({ _id: 'active-admin-mutation', token })
  }
}

export const employeeService = {
  /**
   * Create a new employee with Better-Auth credentials and department/shift assignment
   */
  async createEmployee(
    data: CreateEmployeeDTO,
    creator: { id: string; email: string; role: string }
  ) {
    const { name, email, password, role = 'Employee', dept_id, shiftId, status = 'active' } = data
    if (!(await isAssignableRole(role))) {
      throw employeeError('The selected role is not active or does not exist.', 400)
    }
    if (role === 'Admin' && creator.role !== 'Admin') {
      throw employeeError('Only an Admin can assign the Admin role.', 403)
    }
    if (status !== 'active' && status !== 'disabled') {
      throw employeeError('Invalid employee status.', 400)
    }

    // 1. Check if email already registered
    const existing = await User.findOne({ email: email.toLowerCase() })
    if (existing) {
      const error: any = new Error(`User with email '${email}' already exists.`)
      error.statusCode = 400
      throw error
    }

    // 2. Create user with credentials via Better Auth
    let createdUser: EmployeeUserDocument | null = null
    let signupUserId: string | undefined
    try {
      const signupResult = await auth.api.signUpEmail({
        body: {
          name,
          email: email.toLowerCase(),
          password
        }
      })
      signupUserId = signupResult.user.id

      // Retrieve the Better Auth record before applying application-specific fields.
      createdUser = await User.findById(signupUserId).exec()
      if (!createdUser) {
        throw new Error('Failed to retrieve user after Better Auth signup.')
      }

      createdUser.role = role
      createdUser.status = status
      if (shiftId && mongoose.Types.ObjectId.isValid(shiftId)) {
        createdUser.shift = new mongoose.Types.ObjectId(shiftId)
      }
      await createdUser.save()
      if (status === 'disabled') {
        await revokeUserSessions(createdUser._id)
      }
    } catch (error) {
      if (signupUserId && mongoose.Types.ObjectId.isValid(signupUserId)) {
        const signupUser = createdUser || await User.findById(signupUserId)
        if (signupUser) {
          await removeFailedSignup(signupUser._id)
        }
      }
      throw error
    }

    if (!createdUser) {
      throw new Error('Failed to retrieve user after Better Auth signup.')
    }

    // 4. Assign department if dept_id is provided
    let assignedDept: any = null
    if (dept_id) {
      try {
        assignedDept = await assignDepartmentService({
          userId: createdUser._id.toString(),
          dept_id,
          status: 'active',
          createdBy: creator.id
        })
      } catch (deptErr: any) {
        // Log but do not fail user creation
        console.error('Failed to assign initial department:', deptErr.message)
      }
    }

    // 5. Record Audit Log
    await auditLogService.logEvent({
      actorId: creator.id,
      actorEmail: creator.email,
      actorRole: creator.role,
      action: 'EMPLOYEE_CREATED',
      targetResource: 'Employee',
      targetId: createdUser._id.toString(),
      details: {
        name,
        email,
        role,
        dept_id: dept_id || null,
        shiftId: shiftId || null
      }
    })

    return {
      _id: createdUser._id,
      name: createdUser.name,
      email: createdUser.email,
      role: createdUser.role,
      status: createdUser.status,
      department: assignedDept ? assignedDept.department : null,
      shift: createdUser.shift || null,
      createdAt: createdUser.createdAt
    }
  },

  /**
   * Get all employees with filtering and pagination
   */
  async getAllEmployees(options: EmployeeQueryOptions) {
    const {
      page = 1,
      limit = 10,
      search,
      role,
      status,
      dept_id,
      shiftId
    } = options

    const skip = (page - 1) * limit
    const filter: Record<string, any> = {
      isDeleted: { $ne: true }
    }

    if (search) {
      const prefixSearch = new RegExp(`^${escapeRegex(search)}`, 'i')
      filter.$or = [
        { name: prefixSearch },
        { email: prefixSearch }
      ]
    }

    if (role) {
      filter.role = role
    }

    if (status) {
      filter.status = status
    }

    if (shiftId === 'unassigned') {
      filter.shift = null
    } else if (shiftId) {
      if (!mongoose.Types.ObjectId.isValid(shiftId)) {
        throw employeeError('Invalid shift filter.', 400)
      }
      filter.shift = new mongoose.Types.ObjectId(shiftId)
    }

    // If filtering by department, look up user IDs from DepartmentAssign
    if (dept_id) {
      const activeAssignments = await DepartmentAssign.find({
        dept_id: dept_id.toUpperCase(),
        status: 'active'
      }).select('user').lean()

      const userIds = activeAssignments.map(a => a.user)
      filter._id = { $in: userIds }
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .populate({ path: 'shift', select: 'shiftTitle startAt endAt offDay' })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter)
    ])

    // Hydrate each user with their active department assignment
    const userIds = users.map(u => u._id)
    const assignments = await DepartmentAssign.find({
      user: { $in: userIds },
      status: 'active'
    })
      .populate({ path: 'department', select: 'dept_id name status' })
      .lean()

    const assignmentMap = new Map()
    assignments.forEach(a => {
      assignmentMap.set(a.user.toString(), a.department)
    })

    const employees = users.map((user: any) => ({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role || 'Employee',
      status: user.status || 'active',
      department: assignmentMap.get(user._id.toString()) || null,
      shift: user.shift || null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    }))

    return {
      employees,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    }
  },

  /**
   * Get single employee by ID with assignment history and shift details
   */
  async getEmployeeById(id: string) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error: any = new Error('Invalid employee ID format.')
      error.statusCode = 400
      throw error
    }

    const user: any = await User.findById(id)
      .populate({ path: 'shift', select: 'shiftTitle startAt endAt offDay status' })
      .lean()

    if (!user) {
      const error: any = new Error('Employee not found.')
      error.statusCode = 404
      throw error
    }

    // Fetch department history
    const departmentHistory = await DepartmentAssign.find({ user: id })
      .populate('department', 'dept_id name description status')
      .sort({ createdAt: -1 })
      .lean()

    const activeDepartment = departmentHistory.find(d => d.status === 'active')?.department || null

    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role || 'Employee',
      status: user.status || 'active',
      department: activeDepartment,
      departmentHistory,
      shift: user.shift || null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    }
  },

  /**
   * Get an employee profile with all-time activity summaries and recent records
   */
  async getEmployeeActivity(id: string) {
    const employee = await this.getEmployeeById(id)
    const userId = new mongoose.Types.ObjectId(id)
    const today = getDateKey()

    const [attendanceResults, leaveResults, leaveBalance, taskResults] =
      await Promise.all([
        Attendance.aggregate([
          { $match: { userId } },
          {
            $facet: {
              stats: [
                {
                  $group: {
                    _id: null,
                    totalDays: { $sum: 1 },
                    presentDays: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'absent'] }, 0, 1]
                      }
                    },
                    absentDays: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'absent'] }, 1, 0]
                      }
                    },
                    lateDays: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'late'] }, 1, 0]
                      }
                    },
                    halfDays: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'half_day'] }, 1, 0]
                      }
                    },
                    undertimeDays: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'undertime'] }, 1, 0]
                      }
                    },
                    overtimeDays: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'overtime'] }, 1, 0]
                      }
                    },
                    onTargetDays: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'on_target'] }, 1, 0]
                      }
                    },
                    totalWorkedMinutes: {
                      $sum: { $ifNull: ['$effectiveWorkedMinutes', 0] }
                    }
                  }
                }
              ],
              recent: [{ $sort: { date: -1 } }, { $limit: 20 }]
            }
          }
        ]),
        LeaveRequest.aggregate([
          { $match: { employeeEmail: employee.email } },
          {
            $facet: {
              stats: [
                {
                  $group: {
                    _id: null,
                    totalRequests: { $sum: 1 },
                    requestedDays: { $sum: { $ifNull: ['$workingDays', 0] } },
                    pending: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0]
                      }
                    },
                    approved: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'APPROVED'] }, 1, 0]
                      }
                    },
                    rejected: {
                      $sum: {
                        $cond: [{ $eq: ['$status', 'REJECTED'] }, 1, 0]
                      }
                    },
                    approvedDays: {
                      $sum: {
                        $cond: [
                          { $eq: ['$status', 'APPROVED'] },
                          { $ifNull: ['$workingDays', 0] },
                          0
                        ]
                      }
                    }
                  }
                }
              ],
              recent: [{ $sort: { createdAt: -1 } }, { $limit: 10 }],
              upcomingApproved: [
                { $match: { status: 'APPROVED', startDate: { $gt: today } } },
                { $sort: { startDate: 1 } }
              ]
            }
          }
        ]),
        leaveService.getBalances(employee.email),
        Task.aggregate([
          { $match: { employeeEmail: employee.email } },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              completed: {
                $sum: {
                  $cond: [{ $eq: ['$isCompleted', true] }, 1, 0]
                }
              }
            }
          }
        ])
      ])

    const attendance = attendanceResults[0] || { stats: [], recent: [] }
    const leaves = leaveResults[0] || { stats: [], recent: [], upcomingApproved: [] }
    const attendanceStats = attendance.stats[0] || {
      totalDays: 0,
      presentDays: 0,
      absentDays: 0,
      lateDays: 0,
      halfDays: 0,
      undertimeDays: 0,
      overtimeDays: 0,
      onTargetDays: 0,
      totalWorkedMinutes: 0
    }
    const leaveStats = leaves.stats[0] || {
      totalRequests: 0,
      requestedDays: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      approvedDays: 0
    }
    const taskStats = taskResults[0] || { total: 0, completed: 0 }

    return {
      employee,
      stats: {
        attendance: attendanceStats,
        leaves: {
          ...leaveStats,
          balance: leaveBalance ?? null
        },
        tasks: {
          total: taskStats.total,
          completed: taskStats.completed,
          open: taskStats.total - taskStats.completed,
          completionRate: taskStats.total
            ? Math.round((taskStats.completed / taskStats.total) * 100)
            : 0
        }
      },
      attendance: attendance.recent,
      leaves: [
        ...new Map(
          [...leaves.recent, ...leaves.upcomingApproved].map(leave => [
            String(leave._id),
            leave
          ])
        ).values()
      ],
      absences: attendance.recent.filter(
        (record: { status: string }) => record.status === 'absent'
      )
    }
  },

  /**
   * Update employee details, status, role, shift, or department
   */
  async updateEmployee(
    id: string,
    data: UpdateEmployeeDTO,
    updater: { id: string; email: string; role: string }
  ) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error: any = new Error('Invalid employee ID format.')
      error.statusCode = 400
      throw error
    }

    const releaseAdminLock =
      data.role !== undefined || data.status !== undefined
        ? await acquireAdminMutationLock()
        : null
    try {
    const user = await User.findById(id)
    if (!user) {
      const error: any = new Error('Employee not found.')
      error.statusCode = 404
      throw error
    }

    const isSelf = user._id.toString() === updater.id
    if (isSelf && (data.role !== undefined || data.status !== undefined)) {
      throw employeeError('You cannot change your own role or account status.', 403)
    }
    if (data.role !== undefined) {
      if (!(await isAssignableRole(data.role))) {
        throw employeeError('The selected role is not active or does not exist.', 400)
      }
      if (data.role === 'Admin' && updater.role !== 'Admin') {
        throw employeeError('Only an Admin can assign the Admin role.', 403)
      }
    }
    if (data.status !== undefined && data.status !== 'active' && data.status !== 'disabled') {
      throw employeeError('Invalid employee status.', 400)
    }
    const removesActiveAdmin =
      user.role === 'Admin' &&
      user.status === 'active' &&
      (data.role !== undefined && data.role !== 'Admin' || data.status === 'disabled')
    if (removesActiveAdmin) {
      const activeAdmins = await User.countDocuments({
        role: 'Admin',
        status: 'active',
        isDeleted: { $ne: true }
      })
      if (activeAdmins <= 1) {
        throw employeeError('The last active Admin cannot be demoted or disabled.', 400)
      }
    }

    const updates: Record<string, any> = {}
    if (data.name !== undefined) updates.name = data.name
    if (data.role !== undefined) updates.role = data.role
    if (data.status !== undefined) updates.status = data.status
    if (data.shiftId !== undefined) {
      updates.shift = mongoose.Types.ObjectId.isValid(data.shiftId)
        ? new mongoose.Types.ObjectId(data.shiftId)
        : null
    }

    // Handle department transfer/assignment if dept_id supplied
    if (data.dept_id) {
      const currentActive = await DepartmentAssign.findOne({
        user: id,
        status: 'active'
      })

      if (currentActive) {
        if (currentActive.dept_id !== data.dept_id.toUpperCase()) {
          await transferDepartmentService({
            userId: id,
            toDeptId: data.dept_id,
            fromDeptId: currentActive.dept_id,
            status: 'active',
            updatedBy: updater.id
          })
        }
      } else {
        await assignDepartmentService({
          userId: id,
          dept_id: data.dept_id,
          status: 'active',
          createdBy: updater.id
        })
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true }
    )
      .populate('shift')
      .lean()

    if (updates.status === 'disabled') {
      await revokeUserSessions(user._id)
    }

    // Record audit log
    await auditLogService.logEvent({
      actorId: updater.id,
      actorEmail: updater.email,
      actorRole: updater.role,
      action: 'EMPLOYEE_UPDATED',
      targetResource: 'Employee',
      targetId: id,
      details: updates
    })

    return updatedUser
    } finally {
      if (releaseAdminLock) await releaseAdminLock()
    }
  },

  /**
   * Soft delete or deactivate employee account
   */
  async deleteEmployee(
    id: string,
    deleter: { id: string; email: string; role: string }
  ) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error: any = new Error('Invalid employee ID format.')
      error.statusCode = 400
      throw error
    }

    const releaseAdminLock = await acquireAdminMutationLock()
    try {
    const user = await User.findById(id)
    if (!user) {
      const error: any = new Error('Employee not found.')
      error.statusCode = 404
      throw error
    }

    if (user._id.toString() === deleter.id) {
      throw employeeError('You cannot deactivate your own account.', 403)
    }
    if (user.role === 'Admin' && user.status === 'active') {
      const activeAdmins = await User.countDocuments({
        role: 'Admin',
        status: 'active',
        isDeleted: { $ne: true }
      })
      if (activeAdmins <= 1) {
        throw employeeError('The last active Admin cannot be deactivated.', 400)
      }
    }

    user.status = 'disabled'
    user.isDeleted = true
    user.deletedAt = new Date()
    await user.save()
    await revokeUserSessions(user._id)

    // Deactivate active department assignment
    await DepartmentAssign.updateMany(
      { user: id, status: 'active' },
      { $set: { status: 'disabled', updatedBy: deleter.id } }
    )

    // Record audit log
    await auditLogService.logEvent({
      actorId: deleter.id,
      actorEmail: deleter.email,
      actorRole: deleter.role,
      action: 'EMPLOYEE_DEACTIVATED',
      targetResource: 'Employee',
      targetId: id,
      details: { email: user.email, name: user.name }
    })

    return {
      message: 'Employee account deactivated successfully.',
      id
    }
    } finally {
      await releaseAdminLock()
    }
  }
}

export default employeeService

