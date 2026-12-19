import { Types } from 'mongoose'

export type ResignationStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn'

export interface IResignation {
  userId: Types.ObjectId
  reason: string
  lastWorkingDate: Date
  noticePeriodDays: number
  comments?: string
  status: ResignationStatus
  reviewedBy?: Types.ObjectId | null
  reviewedAt?: Date | null
  reviewNotes?: string
}
