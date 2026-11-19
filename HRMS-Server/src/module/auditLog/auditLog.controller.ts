import type { Request, Response, NextFunction } from 'express'
import { auditLogService } from './auditLog.service.js'

export const auditLogController = {
  /**
   * Get audit logs
   */
  async getAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const limit = parseInt(req.query.limit as string) || 20
      const page = parseInt(req.query.page as string) || 1
      const action = req.query.action as string
      const actorEmail = req.query.actorEmail as string
      const targetResource = req.query.targetResource as string
      const startDate = req.query.startDate as string
      const endDate = req.query.endDate as string

      const result = await auditLogService.getAuditLogs({
        limit,
        page,
        action,
        actorEmail,
        targetResource,
        startDate,
        endDate
      })

      res.status(200).json({
        success: true,
        message: 'Audit logs retrieved successfully',
        data: result.logs,
        pagination: result.pagination
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Get audit log by ID
   */
  async getAuditLogById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id
      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Audit Log ID is required'
        })
      }

      const log = await auditLogService.getAuditLogById(id)
      if (!log) {
        return res.status(404).json({
          success: false,
          message: 'Audit log entry not found'
        })
      }

      res.status(200).json({
        success: true,
        data: log
      })
    } catch (error) {
      next(error)
    }
  }
}

export default auditLogController

