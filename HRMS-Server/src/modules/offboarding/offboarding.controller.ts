import type { NextFunction, Request, Response } from 'express'
import {
  createOffboardingService,
  getAllOffboardingsService,
  updateOffboardingChecklistService
} from './offboarding.service.js'
import { parsePagination } from '../../utils/query.util.js'

export const getAllOffboardingsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can access offboarding records'
      })
    }
    const { page, limit } = parsePagination(req.query.page, req.query.limit, {
      defaultLimit: 50
    })
    const data = await getAllOffboardingsService(page, limit)
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const createOffboardingController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can create offboarding records'
      })
    }
    const data = await createOffboardingService(req.body, req.userId)
    res.status(201).json({
      success: true,
      message: 'Offboarding started',
      data
    })
  } catch (error) {
    next(error)
  }
}

export const updateOffboardingChecklistController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can update offboarding checklists'
      })
    }
    const { checklist, notes } = req.body
    const data = await updateOffboardingChecklistService(
      String(req.params.id),
      checklist || {},
      notes,
      req.userId
    )
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Offboarding record not found'
      })
    }
    res.status(200).json({
      success: true,
      message: 'Offboarding checklist updated',
      data
    })
  } catch (error) {
    next(error)
  }
}
