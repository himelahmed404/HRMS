import { Types } from 'mongoose'
import { SupportTicket, type ISupportTicket } from './helpCenter.model.js'

export const createTicketService = async (
  userId: string,
  payload: Pick<ISupportTicket, 'subject' | 'category' | 'description'>
) => {
  return await SupportTicket.create({
    userId: new Types.ObjectId(userId),
    subject: payload.subject,
    category: payload.category || 'General',
    description: payload.description,
    status: 'open'
  })
}

export const getMyTicketsService = async (
  userId: string,
  page = 1,
  limit = 50
) => {
  return await SupportTicket.find({ userId: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()
}

export const getAllTicketsService = async (page = 1, limit = 50) => {
  return await SupportTicket.find()
    .populate('userId', 'name email')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()
}

export const updateTicketStatusService = async (
  id: string,
  status: ISupportTicket['status']
) => {
  return await SupportTicket.findByIdAndUpdate(
    id,
    { $set: { status } },
    { new: true }
  )
}
