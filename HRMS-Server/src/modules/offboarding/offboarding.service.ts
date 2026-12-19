import { Types } from 'mongoose'
import type { IOffboardingChecklist } from './offboarding.interface.js'
import { Offboarding } from './offboarding.model.js'

export const getAllOffboardingsService = async (page = 1, limit = 50) => {
  return await Offboarding.find()
    .populate('userId', 'name email')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()
}

export const createOffboardingService = async (
  payload: {
    userId: string
    resignationId?: string
    lastWorkingDate: Date | string
    notes?: string
  },
  adminId?: string
) => {
  return await Offboarding.create({
    userId: new Types.ObjectId(payload.userId),
    resignationId: payload.resignationId
      ? new Types.ObjectId(payload.resignationId)
      : null,
    lastWorkingDate: new Date(payload.lastWorkingDate),
    notes: payload.notes ?? '',
    updatedBy: adminId ? new Types.ObjectId(adminId) : null
  })
}

export const updateOffboardingChecklistService = async (
  id: string,
  checklist: Partial<IOffboardingChecklist>,
  notes?: string,
  adminId?: string
) => {
  const doc = await Offboarding.findById(id)
  if (!doc) return null

  doc.checklist = {
    ...doc.checklist,
    ...checklist
  }

  if (notes !== undefined) {
    doc.notes = notes
  }
  if (adminId) {
    doc.updatedBy = new Types.ObjectId(adminId)
  }

  const allDone =
    doc.checklist.assetsReturned &&
    doc.checklist.finalPayrollSettled &&
    doc.checklist.exitInterviewCompleted &&
    doc.checklist.accountDeactivated

  doc.status = allDone ? 'completed' : 'in_progress'
  doc.completedAt = allDone ? new Date() : null

  await doc.save()
  return doc
}
