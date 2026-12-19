import type { NextFunction, Request, Response } from 'express'
import mongoose from 'mongoose'
import {
  deleteReviewQueueItemService,
  getReviewQueueService,
  processReviewQueueItemService,
  type ReviewQueueItemType
} from './reviewQueue.service.js'
import { asString, parsePagination } from '../../utils/query.util.js'

const VALID_TYPES: ReviewQueueItemType[] = [
  'leave',
  'resignation',
  'attendance-correction'
]

export const getReviewQueueController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!['Admin', 'HR'].includes(req.userRole || '')) {
      return res.status(403).json({
        success: false,
        message: 'Only Admin or HR can access the review queue'
      })
    }
    const typeParam = asString(req.query.type, 40)
    if (typeParam && !VALID_TYPES.includes(typeParam as ReviewQueueItemType)) {
      return res.status(400).json({ success: false, message: 'Invalid type' })
    }
    const { page, limit } = parsePagination(req.query.page, req.query.limit, {
      defaultLimit: 50,
      maxSkip: 10_000
    })
    const data = await getReviewQueueService(
      typeParam as ReviewQueueItemType | undefined,
      page,
      limit
    )
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const processReviewQueueItemController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!['Admin', 'HR'].includes(req.userRole || '') || !req.userId) {
      return res.status(403).json({
        success: false,
        message: 'Only Admin or HR can process review queue items'
      })
    }
    const type = String(req.params.type) as ReviewQueueItemType
    const id = String(req.params.id)
    const { action, reviewNotes } = req.body || {}

    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid type' })
    }
    if (!['approved', 'rejected', 'cancelled'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be approved, rejected, or cancelled'
      })
    }
    if (reviewNotes !== undefined && (typeof reviewNotes !== 'string' || reviewNotes.length > 2000)) {
      return res.status(400).json({
        success: false,
        message: 'Review notes must be text no longer than 2000 characters.'
      })
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid review item ID.' })
    }
    if (action === 'cancelled' && type !== 'leave') {
      return res.status(400).json({
        success: false,
        message: 'Only leave requests can be cancelled'
      })
    }

    const data = await processReviewQueueItemService(
      type,
      id,
      action,
      req.userId,
      reviewNotes
    )
    if (!data) {
      return res.status(404).json({ success: false, message: 'Item not found' })
    }

    res.status(200).json({
      success: true,
      message: `Item ${action} successfully`,
      data
    })
  } catch (error) {
    next(error)
  }
}

export const deleteReviewQueueItemController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!['Admin', 'HR'].includes(req.userRole || '')) {
      return res.status(403).json({ success: false, message: 'Forbidden' })
    }
    const type = String(req.params.type) as ReviewQueueItemType
    const id = String(req.params.id)
    if (!VALID_TYPES.includes(type) || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid review item.' })
    }
    const removed = await deleteReviewQueueItemService(type, id)
    if (!removed) {
      return res.status(404).json({
        success: false,
        message: 'Only pending review items can be deleted.'
      })
    }
    return res.status(200).json({ success: true, message: 'Deleted successfully' })
  } catch (error) {
    next(error)
  }
}
