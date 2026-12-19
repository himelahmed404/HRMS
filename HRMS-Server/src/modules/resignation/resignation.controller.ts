import type { NextFunction, Request, Response } from 'express'
import mongoose from 'mongoose'
import {
  createResignationService,
  getAllResignationsService,
  getMyResignationsService,
  updateResignationStatusService,
  withdrawResignationService
} from './resignation.service.js'
import { parsePagination } from '../../utils/query.util.js'

export const createResignationController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' })
    }
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, message: 'Invalid resignation request.' })
    }
    const data = await createResignationService(req.userId, req.body)
    res.status(201).json({
      success: true,
      message: 'Resignation submitted successfully',
      data
    })
  } catch (error) {
    next(error)
  }
}

export const getMyResignationsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' })
    }
    const { page, limit } = parsePagination(req.query.page, req.query.limit, {
      defaultLimit: 50
    })
    const data = await getMyResignationsService(req.userId, page, limit)
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const getAllResignationsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can view all resignations'
      })
    }
    const { page, limit } = parsePagination(req.query.page, req.query.limit, {
      defaultLimit: 50
    })
    const data = await getAllResignationsService(page, limit)
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const updateResignationStatusController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin' || !req.userId) {
      return res.status(403).json({
        success: false,
        message: 'Only admins can review resignations'
      })
    }
    const { status, reviewNotes } = req.body
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be approved or rejected'
      })
    }
    if (reviewNotes !== undefined && (typeof reviewNotes !== 'string' || reviewNotes.length > 2000)) {
      return res.status(400).json({ success: false, message: 'Review notes must be no longer than 2000 characters.' })
    }
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ success: false, message: 'Invalid resignation ID.' })
    }
    const data = await updateResignationStatusService(
      String(req.params.id),
      status,
      req.userId,
      reviewNotes
    )
    if (!data) {
      return res.status(404).json({ success: false, message: 'Resignation not found' })
    }
    res.status(200).json({
      success: true,
      message: `Resignation ${status}`,
      data
    })
  } catch (error) {
    next(error)
  }
}

export const withdrawResignationController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' })
    }
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ success: false, message: 'Invalid resignation ID.' })
    }
    const data = await withdrawResignationService(String(req.params.id), req.userId)
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Pending resignation not found'
      })
    }
    res.status(200).json({
      success: true,
      message: 'Resignation withdrawn',
      data
    })
  } catch (error) {
    next(error)
  }
}
