import type { Request, Response, NextFunction } from 'express'
import { employeeService } from './employee.service.js'
import { asString, parsePagination } from '../../utils/query.util.js'
import { User } from '../auth/user.model.js'
import {
  isValidPassword,
  PASSWORD_POLICY_MESSAGE
} from '../../utils/password.util.js'

export const employeeController = {
  async updateMyProfile(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.userId) {
        return res.status(401).json({ success: false, message: 'Unauthorized' })
      }
      const name = req.body?.name
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
        return res.status(400).json({
          success: false,
          message: 'Username must be between 1 and 100 characters.'
        })
      }

      const updated = await User.findByIdAndUpdate(
        req.userId,
        { $set: { name: name.trim() } },
        { new: true, runValidators: true }
      )
        .select('_id name email role status')
        .lean()
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Profile not found.' })
      }
      return res.status(200).json({ success: true, data: updated })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Create new employee
   */
  async createEmployee(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.userId || !req.userEmail || !req.userRole) {
        return res.status(401).json({ success: false, message: 'Authentication required.' })
      }
      const { name, email, password, role, dept_id, shiftId, status } = req.body

      if (!name || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Employee name is required.'
        })
      }

      if (!email || !email.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Employee email is required.'
        })
      }

      if (typeof password !== 'string' || !isValidPassword(password)) {
        return res.status(400).json({
          success: false,
          message: PASSWORD_POLICY_MESSAGE
        })
      }

      const creator = {
        id: req.userId,
        email: req.userEmail,
        role: req.userRole
      }

      const newEmployee = await employeeService.createEmployee(
        {
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          dept_id,
          shiftId,
          status
        },
        creator
      )

      res.status(201).json({
        success: true,
        message: 'Employee created and assigned successfully.',
        data: newEmployee
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Get all employees
   */
  async getAllEmployees(req: Request, res: Response, next: NextFunction) {
    try {
      const { page, limit } = parsePagination(req.query.page, req.query.limit)
      const search = asString(req.query.search, 80)
      const role = asString(req.query.role, 40)
      const status = asString(req.query.status, 20)
      const dept_id = asString(req.query.dept_id, 40)
      const shiftId = asString(req.query.shiftId, 50)

      const result = await employeeService.getAllEmployees({
        page,
        limit,
        ...(search !== undefined ? { search } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(dept_id !== undefined ? { dept_id } : {}),
        ...(shiftId !== undefined ? { shiftId } : {})
      })

      res.status(200).json({
        success: true,
        message: 'Employees retrieved successfully.',
        data: result.employees,
        pagination: result.pagination
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Get employee by ID
   */
  async getEmployeeById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string
      const employee = await employeeService.getEmployeeById(id)

      res.status(200).json({
        success: true,
        data: employee
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Get employee profile and activity summaries
   */
  async getEmployeeActivity(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string
      const activity = await employeeService.getEmployeeActivity(id)

      res.status(200).json({
        success: true,
        data: activity
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Update employee
   */
  async updateEmployee(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.userId || !req.userEmail || !req.userRole) {
        return res.status(401).json({ success: false, message: 'Authentication required.' })
      }
      const id = req.params.id as string
      const updater = {
        id: req.userId,
        email: req.userEmail,
        role: req.userRole
      }

      const updated = await employeeService.updateEmployee(id, req.body, updater)

      res.status(200).json({
        success: true,
        message: 'Employee updated successfully.',
        data: updated
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Delete / deactivate employee
   */
  async deleteEmployee(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.userId || !req.userEmail || !req.userRole) {
        return res.status(401).json({ success: false, message: 'Authentication required.' })
      }
      const id = req.params.id as string
      const deleter = {
        id: req.userId,
        email: req.userEmail,
        role: req.userRole
      }

      const result = await employeeService.deleteEmployee(id, deleter)

      res.status(200).json({
        success: true,
        message: result.message,
        data: { id: result.id }
      })
    } catch (error) {
      next(error)
    }
  }
}

export default employeeController

