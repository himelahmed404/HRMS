import type { Request, Response, NextFunction } from 'express'
import { auditLogService } from './auditLog.service.js'
import { asString, parsePagination } from '../../utils/query.util.js'

export const auditLogController = {
  /**
   * Get audit logs
   */
  async getAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const { limit, page } = parsePagination(req.query.page, req.query.limit, {
        defaultLimit: 20
      })
      const action = asString(req.query.action, 100)
      const actorEmail = asString(req.query.actorEmail, 100)
      const targetResource = asString(req.query.targetResource, 100)
      const startDate = asString(req.query.startDate, 30)
      const endDate = asString(req.query.endDate, 30)
      if (
        (startDate && !Number.isFinite(Date.parse(startDate))) ||
        (endDate && !Number.isFinite(Date.parse(endDate)))
      ) {
        return res.status(400).json({
          success: false,
          message: 'Date filters must be valid dates.'
        })
      }

      const result = await auditLogService.getAuditLogs({
        limit,
        page,
        ...(action !== undefined ? { action } : {}),
        ...(actorEmail !== undefined ? { actorEmail } : {}),
        ...(targetResource !== undefined ? { targetResource } : {}),
        ...(startDate !== undefined ? { startDate } : {}),
        ...(endDate !== undefined ? { endDate } : {})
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

