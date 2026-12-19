import type { NextFunction, Request, Response } from 'express'
import {
  getNotificationsService,
  markNotificationsReadService
} from './notification.service.js'
import User from '../auth/user.model.js'

export const getNotificationsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' })
      return
    }
    const user = await User.findById(req.userId).select('mustChangePassword')
    const data = await getNotificationsService(
      req.userId,
      user?.mustChangePassword === true
    )
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const markNotificationsReadController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' })
      return
    }
    const notificationId =
      typeof req.params.notificationId === 'string'
        ? req.params.notificationId
        : undefined
    const data = await markNotificationsReadService(
      req.userId,
      notificationId
    )
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}
