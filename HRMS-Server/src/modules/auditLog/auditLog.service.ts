import AuditLog from './auditLog.model.js'
import type { AuditLogInterface, IAuditLogQueryOptions } from './auditLog.interface.js'
import { logger } from '../../utils/logger.js'
import { escapeRegex } from '../../utils/query.util.js'

export const auditLogService = {
  /**
   * Record a new audit log event in the database
   */
  async logEvent(data: Partial<AuditLogInterface>): Promise<AuditLogInterface | null> {
    try {
      const entry = await AuditLog.create(data)
      return entry
    } catch (err: any) {
      // Non-blocking: audit failure should not crash main request
      logger.error({
        message: 'Failed to record audit log',
        error: err.message,
        payload: data
      })
      return null
    }
  },

  /**
   * Query audit logs with pagination and filters
   */
  async getAuditLogs(options: IAuditLogQueryOptions) {
    const {
      limit = 20,
      page = 1,
      action,
      actorEmail,
      targetResource,
      startDate,
      endDate
    } = options

    const skip = (page - 1) * limit
    const filter: Record<string, any> = {}

    if (action) {
      filter.action = action
    }
    if (actorEmail) {
      filter.actorEmail = { $regex: escapeRegex(actorEmail), $options: 'i' }
    }
    if (targetResource) {
      filter.targetResource = targetResource
    }

    if (startDate || endDate) {
      filter.createdAt = {}
      if (startDate) {
        filter.createdAt.$gte = new Date(startDate)
      }
      if (endDate) {
        filter.createdAt.$lte = new Date(endDate)
      }
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter)
    ])

    return {
      logs,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    }
  },

  /**
   * Get single audit log entry by ID
   */
  async getAuditLogById(id: string) {
    return AuditLog.findById(id).lean()
  }
}

export default auditLogService

