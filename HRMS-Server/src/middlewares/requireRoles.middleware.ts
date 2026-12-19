import type { NextFunction, Request, Response } from 'express'

export const requireRoles = (...roles: string[]) => (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!req.userId || !req.userRole) {
    return res.status(401).json({ success: false, message: 'Authentication required.' })
  }

  if (!roles.includes(req.userRole)) {
    return res.status(403).json({ success: false, message: 'Insufficient permissions.' })
  }

  next()
}
