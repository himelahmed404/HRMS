import type { NextFunction, Request, Response } from 'express'
import {
  getSystemSettingsService,
  getUserSettingsService,
  updateSystemSettingsService,
  updateUserSettingsService
} from './settings.service.js'

export const getSystemSettingsController = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = await getSystemSettingsService()
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const updateSystemSettingsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can update system settings'
      })
    }
    const data = await updateSystemSettingsService(req.body, req.userId)
    res.status(200).json({
      success: true,
      message: 'System settings updated successfully',
      data
    })
  } catch (error) {
    next(error)
  }
}

export const getUserSettingsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' })
    }
    const data = await getUserSettingsService(req.userId)
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const updateUserSettingsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' })
    }
    const data = await updateUserSettingsService(req.userId, req.body)
    res.status(200).json({
      success: true,
      message: 'User settings updated successfully',
      data
    })
  } catch (error) {
    next(error)
  }
}
