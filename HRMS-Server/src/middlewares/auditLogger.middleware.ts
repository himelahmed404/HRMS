import type { NextFunction, Request, Response } from 'express'
import { AuditLog } from '../modules/auditLog/auditLog.model.js'
import { logger } from '../utils/logger.js'

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

const EXCLUDED_PREFIXES = ['/api/auth', '/api/health']

export const auditLoggerMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!MUTATING_METHODS.has(req.method)) {
    return next()
  }

  const url = req.originalUrl.split('?')[0] || ''
  if (
    EXCLUDED_PREFIXES.some(
      prefix => url === prefix || url.startsWith(`${prefix}/`)
    )
  ) {
    return next()
  }

  res.on('finish', () => {
    const denied = res.statusCode === 401 || res.statusCode === 403
    if (res.statusCode >= 400 && !denied) return

    const segments = url.replace(/^\/api\/?/, '').split('/').filter(Boolean)
    const targetResource = segments[0] || 'unknown'
    const targetId = segments.length > 1 ? segments[1] : undefined

    AuditLog.create({
      actorId: req.userId || undefined,
      actorEmail: req.userEmail || 'unknown',
      actorRole: req.userRole || 'Unknown',
      action: denied
        ? `DENIED ${req.method} ${url}`
        : `${req.method} ${url}`,
      targetResource,
      targetId,
      details: {
        method: req.method,
        path: url,
        statusCode: res.statusCode,
        outcome: denied ? 'denied' : 'success'
      },
      ipAddress: req.ip || req.socket.remoteAddress || ''
    }).catch(() => {
      logger.error({ message: 'Failed to record mutation audit event' })
    })
  })

  next()
}

export const authSignInAuditMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (req.method !== 'POST') return next()

  res.on('finish', () => {
    const outcome = res.statusCode >= 200 && res.statusCode < 300
      ? 'SUCCESS'
      : 'FAILURE'
    AuditLog.create({
      actorEmail: 'unknown',
      actorRole: 'Unknown',
      action: `SIGN_IN_${outcome}`,
      targetResource: 'auth',
      details: {
        statusCode: res.statusCode,
        outcome: outcome.toLowerCase()
      },
      ipAddress: req.ip || req.socket.remoteAddress || ''
    }).catch(() => {
      logger.error({ message: 'Failed to record sign-in audit event' })
    })
  })

  next()
}
