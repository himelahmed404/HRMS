import { Schema, model, Types } from 'mongoose'

export interface ISupportTicket {
  userId: Types.ObjectId
  subject: string
  category: 'IT' | 'HR' | 'Payroll' | 'General'
  description: string
  status: 'open' | 'in_progress' | 'resolved'
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subject: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['IT', 'HR', 'Payroll', 'General'],
      default: 'General'
    },
    description: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved'],
      default: 'open'
    }
  },
  { timestamps: true }
)

supportTicketSchema.index({ userId: 1, createdAt: -1 })
supportTicketSchema.index({ createdAt: -1 })

export const SupportTicket = model<ISupportTicket>(
  'SupportTicket',
  supportTicketSchema
)
