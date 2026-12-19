import { Schema, model } from 'mongoose'
import type { IResignation } from './resignation.interface.js'

const resignationSchema = new Schema<IResignation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, trim: true },
    lastWorkingDate: { type: Date, required: true },
    noticePeriodDays: { type: Number, default: 30, min: 0 },
    comments: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'withdrawn'],
      default: 'pending'
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, default: '', trim: true }
  },
  { timestamps: true }
)

resignationSchema.index({ status: 1, createdAt: -1 })
resignationSchema.index({ userId: 1, createdAt: -1 })

export const Resignation = model<IResignation>('Resignation', resignationSchema)
