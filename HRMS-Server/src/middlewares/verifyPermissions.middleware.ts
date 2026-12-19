import type { NextFunction, Request, Response } from 'express'
import type { PermissionKey } from '../constants/permissions.constant.js'
import { logger } from '../utils/logger.js'

const verifyPermissions = (requiredPermissions: PermissionKey[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const userPermissions = req?.permissions || {}
    const hasPermission = requiredPermissions.every(
      permission => userPermissions[permission]
    )

    if (!hasPermission) {
      logger.warn({
        reqUrl: req.originalUrl,
        userId: req.userId,
        message: 'Permission denied',
        requiredPermissions
      })
      return res.status(403).json({ message: 'Insufficient permissions' })
    }
    next()
  }
}

export default verifyPermissions
