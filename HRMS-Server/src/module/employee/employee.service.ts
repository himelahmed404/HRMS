import mongoose from 'mongoose'
import User from '../auth/user.model.js'
import { auth } from '../../config/auth.config.js'
import DepartmentAssign from '../departmentAssign/departmentAssign.model.js'
import {
  assignDepartmentService,
  transferDepartmentService
} from '../departmentAssign/departmentAssign.service.js'
import Shift from '../shiftHoliday/shift/shift.model.js'
import auditLogService from '../auditLog/auditLog.service.js'
import type {
  CreateEmployeeDTO,
  UpdateEmployeeDTO,
  EmployeeQueryOptions
} from './employee.interface.js'

export const employeeService = {
  /**
   * Create a new employee with Better-Auth credentials and department/shift assignment
   */
  async createEmployee(
    data: CreateEmployeeDTO,
    creator: { id: string; email: string; role: string }
  ) {
    const { name, email, password, role = 'Employee', dept_id, shiftId, status = 'active' } = data

    // 1. Check if email already registered
    const existing = await User.findOne({ email: email.toLowerCase() })
    if (existing) {
      const error: any = new Error(`User with email '${email}' already exists.`)
      error.statusCode = 400
      throw error
    }

    // 2. Create user with credentials via Better Auth
    await auth.api.signUpEmail({
      body: {
        name,
        email: email.toLowerCase(),
        password
      }
    })

    // 3. Retrieve created user to set role and status
    const createdUser = await User.findOne({ email: email.toLowerCase() })
    if (!createdUser) {
      const error: any = new Error('Failed to retrieve user after Better Auth signup.')
      error.statusCode = 500
      throw error
    }

    createdUser.role = role
    createdUser.status = status
    if (shiftId && mongoose.Types.ObjectId.isValid(shiftId)) {
      createdUser.shift = new mongoose.Types.ObjectId(shiftId)
    }
    await createdUser.save()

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
      dept_id
    } = options

    const skip = (page - 1) * limit
    const filter: Record<string, any> = {
      isDeleted: { $ne: true }
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ]
    }

    if (role) {
      filter.role = role
    }

    if (status) {
      filter.status = status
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

    const user = await User.findById(id)
    if (!user) {
      const error: any = new Error('Employee not found.')
      error.statusCode = 404
      throw error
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

    const user = await User.findById(id)
    if (!user) {
      const error: any = new Error('Employee not found.')
      error.statusCode = 404
      throw error
    }

    user.status = 'disabled'
    user.isDeleted = true
    user.deletedAt = new Date()
    await user.save()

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
  }
}

export default employeeService

