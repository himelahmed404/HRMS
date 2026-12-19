import { Types } from 'mongoose'
import type { IResignation, ResignationStatus } from './resignation.interface.js'
import { Resignation } from './resignation.model.js'

export const createResignationService = async (
  userId: string,
  payload: Pick<IResignation, 'reason' | 'lastWorkingDate' | 'noticePeriodDays' | 'comments'>
) => {
  const lastWorkingDate = new Date(payload.lastWorkingDate)
  if (
    typeof payload.reason !== 'string' ||
    !payload.reason.trim() ||
    payload.reason.length > 2000 ||
    !Number.isFinite(lastWorkingDate.getTime()) ||
    payload.noticePeriodDays !== undefined &&
      (!Number.isInteger(payload.noticePeriodDays) || payload.noticePeriodDays < 0 || payload.noticePeriodDays > 365) ||
    payload.comments !== undefined &&
      (typeof payload.comments !== 'string' || payload.comments.length > 2000)
  ) {
    const error = new Error('Invalid resignation request.')
    Object.assign(error, { statusCode: 400 })
    throw error
  }

  return await Resignation.create({
    userId: new Types.ObjectId(userId),
    reason: payload.reason,
    lastWorkingDate,
    noticePeriodDays: payload.noticePeriodDays ?? 30,
    comments: payload.comments ?? '',
    status: 'pending'
  })
}

export const getMyResignationsService = async (
  userId: string,
  page = 1,
  limit = 50
) => {
  return await Resignation.find({ userId: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()
}

export const getAllResignationsService = async (page = 1, limit = 50) => {
  return await Resignation.find()
    .populate('userId', 'name email')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()
}

export const updateResignationStatusService = async (
  id: string,
  status: ResignationStatus,
  reviewerId: string,
  reviewNotes?: string
) => {
  return await Resignation.findOneAndUpdate(
    { _id: id, status: 'pending' },
    {
      $set: {
        status,
        reviewedBy: new Types.ObjectId(reviewerId),
        reviewedAt: new Date(),
        ...(reviewNotes !== undefined ? { reviewNotes } : {})
      }
    },
    { new: true }
  )
}

export const withdrawResignationService = async (id: string, userId: string) => {
  return await Resignation.findOneAndUpdate(
    { _id: id, userId: new Types.ObjectId(userId), status: 'pending' },
    { $set: { status: 'withdrawn' } },
    { new: true }
  )
}
