import type { NextFunction, Request, Response } from 'express'
import { fromNodeHeaders } from 'better-auth/node'
import { auth } from '../config/auth.config.js'
import Role from '../module/role/role.model.js'
import User from '../module/auth/user.model.js'
import { PERMISSIONS_LIST } from '../constants/permissions.constant.js'

export const verifyUserMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers)
    })

    if (!session) {
      res.status(401).json({ message: 'Unauthorized' })
      return
    }

    req.userId = session.user.id
    req.username = session.user.name || session.user.email
    req.userEmail = session.user.email

    // Resolve user role: check session, or fallback to user database record
    let userRole = (session.user as any).role
    if (!userRole) {
      const dbUser: any = await User.findById(session.user.id).select('role').lean()
      userRole = dbUser?.role || 'Employee'
    }
    req.userRole = userRole

    // If Admin, grant universal permissions
    if (userRole === 'Admin') {
      req.permissions = Object.fromEntries(
        PERMISSIONS_LIST.map(permission => [permission, true])
      )
      return next()
    }

    // Dynamic resolution for other roles (HR, Employee, Custom)
    const roleDoc = await Role.findOne({ name: userRole, isDeleted: false }).lean()

    if (roleDoc && roleDoc.permissions) {
      req.permissions = roleDoc.permissions as Record<string, boolean>
    } else {
      // Default safe permission set
      req.permissions = Object.fromEntries(
        PERMISSIONS_LIST.map(permission => [
          permission,
          permission.startsWith('read')
        ])
      )
    }

    next()
  } catch (error) {
    next(error)
  }
}

export const verifyUser = verifyUserMiddleware
export default verifyUserMiddleware
