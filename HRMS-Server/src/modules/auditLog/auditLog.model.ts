import mongoose, { Schema } from 'mongoose'
import type { AuditLogInterface } from './auditLog.interface.js'

const auditLogSchema = new Schema<AuditLogInterface>(
  {
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false
    },
    actorEmail: {
      type: String,
      required: true,
      index: true
    },
    actorRole: {
      type: String,
      required: true,
      default: 'Admin'
    },
    action: {
      type: String,
      required: true,
      index: true
    },
    targetResource: {
      type: String,
      required: true,
      index: true
    },
    targetId: {
      type: String,
      required: false
    },
    details: {
      type: Schema.Types.Mixed,
      default: {}
    },
    ipAddress: {
      type: String,
      required: false
    }
  },
  {
    timestamps: true
  }
)

auditLogSchema.index({ createdAt: -1 })

export const AuditLog =
  (mongoose.models.AuditLog as mongoose.Model<AuditLogInterface>) ||
  mongoose.model<AuditLogInterface>('AuditLog', auditLogSchema)

export default AuditLog

