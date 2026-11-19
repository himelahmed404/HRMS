import type { Request, Response, NextFunction } from 'express'
import { employeeService } from './employee.service.js'

export const employeeController = {
  /**
   * Create new employee
   */
  async createEmployee(req: Request, res: Response, next: NextFunction) {
    try {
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

      if (!password || password.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 8 characters long.'
        })
      }

      const creator = {
        id: req.userId!,
        email: req.userEmail || req.username || 'admin@hrms.com',
        role: req.userRole || 'Admin'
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
      const page = parseInt(req.query.page as string) || 1
      const limit = parseInt(req.query.limit as string) || 10
      const search = req.query.search as string
      const role = req.query.role as string
      const status = req.query.status as string
      const dept_id = req.query.dept_id as string

      const result = await employeeService.getAllEmployees({
        page,
        limit,
        search,
        role,
        status,
        dept_id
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
   * Update employee
   */
  async updateEmployee(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string
      const updater = {
        id: req.userId!,
        email: req.userEmail || req.username || 'admin@hrms.com',
        role: req.userRole || 'Admin'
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
      const id = req.params.id as string
      const deleter = {
        id: req.userId!,
        email: req.userEmail || req.username || 'admin@hrms.com',
        role: req.userRole || 'Admin'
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

