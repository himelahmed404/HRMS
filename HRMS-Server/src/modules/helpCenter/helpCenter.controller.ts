import type { NextFunction, Request, Response } from 'express'
import {
  createTicketService,
  getAllTicketsService,
  getMyTicketsService,
  updateTicketStatusService
} from './helpCenter.service.js'
import { parsePagination } from '../../utils/query.util.js'

export const createTicketController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' })
    }
    const data = await createTicketService(req.userId, req.body)
    res.status(201).json({
      success: true,
      message: 'Support ticket created',
      data
    })
  } catch (error) {
    next(error)
  }
}

export const getMyTicketsController = async (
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
    const data = await getMyTicketsService(req.userId, page, limit)
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const getAllTicketsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can view all tickets'
      })
    }
    const { page, limit } = parsePagination(req.query.page, req.query.limit, {
      defaultLimit: 50
    })
    const data = await getAllTicketsService(page, limit)
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const updateTicketStatusController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.userRole !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can update ticket status'
      })
    }
    const { status } = req.body
    if (!['open', 'in_progress', 'resolved'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' })
    }
    const data = await updateTicketStatusService(String(req.params.id), status)
    if (!data) {
      return res.status(404).json({ success: false, message: 'Ticket not found' })
    }
    res.status(200).json({
      success: true,
      message: 'Ticket status updated',
      data
    })
  } catch (error) {
    next(error)
  }
}
