import type { Request, Response, NextFunction } from 'express'
import { createHash, timingSafeEqual } from 'node:crypto'
import type { Document } from 'mongodb'
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node'
import { auth, authMongoClient } from '../../config/auth.config.js'
import { authService } from './auth.service.js'
import { User } from './user.model.js'
import { normalizeRolePermissions } from '../../constants/permissions.constant.js'
import { getRoleAuthorizationData } from '../role/role.service.js'
import {
  isValidPassword,
  PASSWORD_POLICY_MESSAGE
} from '../../utils/password.util.js'

type SessionUserFields = {
  name?: string
  email: string
  role?: string
  status?: string
  isDeleted?: boolean
  mustChangePassword?: boolean
}

export const getMeController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const session = await authService.getSession(fromNodeHeaders(req.headers))

    if (!session) {
      res.status(401).json({ message: 'Unauthorized' })
      return
    }

    const user = await User.findById(session.user.id)
      .select('name email role status isDeleted mustChangePassword')
      .lean<SessionUserFields>()
    if (!user || user.status !== 'active' || user.isDeleted === true) {
      return res.status(401).json({ message: 'Unauthorized' })
    }

    const role = user.role || 'Employee'
    const roleDoc = await getRoleAuthorizationData(role)
    const permissions = normalizeRolePermissions(
      roleDoc?.status === 'active' ? roleDoc.permissions : undefined,
      role
    )

    res.json({
      ...session,
      user: {
        ...session.user,
        name: user.name || session.user.name,
        email: user.email,
        role,
        mustChangePassword: user.mustChangePassword,
        permissions
      }
    })
  } catch (error) {
    next(error)
  }
}

export const betterAuthHandler = toNodeHandler(auth)

export const changePasswordController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      !isValidPassword(newPassword)
    ) {
      return res.status(400).json({
        success: false,
        message: `Current password and a valid new password are required. ${PASSWORD_POLICY_MESSAGE}`
      })
    }

    await auth.api.changePassword({
      headers: fromNodeHeaders(req.headers),
      body: { currentPassword, newPassword, revokeOtherSessions: true }
    })

    const updateResult = await User.updateOne(
      { _id: req.userId },
      { $set: { mustChangePassword: false } }
    )
    if (updateResult.matchedCount !== 1) {
      throw new Error('Unable to update password-change status')
    }

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    })
  } catch (error) {
    next(error)
  }
}

export const setupFirstAdminController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const configuredToken = process.env.BOOTSTRAP_TOKEN
    const suppliedToken = req.get('x-bootstrap-token')
    if (!configuredToken || configuredToken.length < 32 || !suppliedToken) {
      return res.status(403).json({
        success: false,
        message: 'First-admin setup is not enabled.'
      })
    }

    const configuredDigest = createHash('sha256').update(configuredToken).digest()
    const suppliedDigest = createHash('sha256').update(suppliedToken).digest()
    if (!timingSafeEqual(configuredDigest, suppliedDigest)) {
      return res.status(403).json({
        success: false,
        message: 'First-admin setup is not enabled.'
      })
    }

    const { email, password } = req.body || {}
    if (
      typeof email !== 'string' ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== 'string' ||
      !isValidPassword(password)
    ) {
      return res.status(400).json({
        success: false,
        message: `A valid email and a valid password are required. ${PASSWORD_POLICY_MESSAGE}`
      })
    }

    const bootstrapLocks = authMongoClient.db().collection<
      Document & { _id: string; createdAt: Date }
    >('system_bootstrap')
    try {
      await bootstrapLocks.insertOne({
        _id: 'first-admin',
        createdAt: new Date()
      })
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'First-admin setup has already been used.'
        })
      }
      throw error
    }

    const existingCount = await User.countDocuments()
    if (existingCount > 0) {
      await bootstrapLocks.deleteOne({ _id: 'first-admin' })
      return res.status(403).json({
        success: false,
        message: 'Users already exist'
      })
    }

    const name = email.split('@')[0] || 'Admin'
    const result = await auth.api.signUpEmail({
      body: { email: email.toLowerCase(), password, name }
    })
    const createdUser = await User.findOne({ email: email.toLowerCase() })
    if (!createdUser) {
      throw new Error('Unable to retrieve the first administrator after signup.')
    }
    createdUser.role = 'Admin'
    createdUser.status = 'active'
    createdUser.mustChangePassword = true
    await createdUser.save()

    return res.status(201).json({
      success: true,
      message: 'First administrator created.',
      data: result.user
    })
  } catch (error) {
    next(error)
  }
}

export const authController = {
  getMe: getMeController,
  betterAuthHandler,
  changePassword: changePasswordController,
  setupFirstAdmin: setupFirstAdminController
}

export default authController
