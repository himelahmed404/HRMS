import mongoose, { Schema, type Model } from 'mongoose'

export interface INotification {
  userId: Schema.Types.ObjectId
  title: string
  message: string
  type: 'welcome' | 'password' | 'info'
  read: boolean
  readAt?: Date | null
  createdAt?: Date
  updatedAt?: Date
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['welcome', 'password', 'info'],
      default: 'info'
    },
    read: { type: Boolean, default: false },
    readAt: { type: Date, default: null }
  },
  { timestamps: true }
)

export const Notification =
  (mongoose.models.Notification as Model<INotification> | undefined) ??
  mongoose.model<INotification>('Notification', notificationSchema)
