import { Schema, model } from 'mongoose'
import type { IOffboarding } from './offboarding.interface.js'

const offboardingSchema = new Schema<IOffboarding>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    resignationId: {
      type: Schema.Types.ObjectId,
      ref: 'Resignation',
      default: null
    },
    lastWorkingDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['in_progress', 'completed'],
      default: 'in_progress'
    },
    checklist: {
      assetsReturned: { type: Boolean, default: false },
      finalPayrollSettled: { type: Boolean, default: false },
      exitInterviewCompleted: { type: Boolean, default: false },
      accountDeactivated: { type: Boolean, default: false }
    },
    notes: { type: String, default: '', trim: true },
    completedAt: { type: Date, default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
)

offboardingSchema.index({ createdAt: -1 })

export const Offboarding = model<IOffboarding>('Offboarding', offboardingSchema)
