import mongoose, { Schema } from 'mongoose'

export interface IAttendanceCorrection {
  userId: mongoose.Types.ObjectId
  date: string
  requestedCheckIn?: string
  requestedCheckOut?: string
  reason: string
  status: 'pending' | 'approved' | 'rejected'
  reviewedBy?: mongoose.Types.ObjectId
  reviewedAt?: Date
  reviewNotes?: string
  createdAt?: Date
  updatedAt?: Date
}

const attendanceCorrectionSchema = new Schema<IAttendanceCorrection>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    date: { type: String, required: true },
    requestedCheckIn: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    requestedCheckOut: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    reason: { type: String, required: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNotes: { type: String, maxlength: 2000 }
  },
  { timestamps: true }
)

attendanceCorrectionSchema.index({ status: 1, createdAt: -1 })

export const AttendanceCorrection =
  (mongoose.models.AttendanceCorrection as mongoose.Model<IAttendanceCorrection>) ||
  mongoose.model<IAttendanceCorrection>(
    'AttendanceCorrection',
    attendanceCorrectionSchema
  )

export default AttendanceCorrection
