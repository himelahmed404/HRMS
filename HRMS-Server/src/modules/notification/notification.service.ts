import { Types } from 'mongoose'
import { Notification } from './notification.model.js'

export const getNotificationsService = async (
  userId: string,
  mustChangePassword: boolean
) => {
  const ownerId = new Types.ObjectId(userId)
  const existingWelcome = await Notification.findOne({
    userId: ownerId,
    type: 'welcome'
  })
  if (!existingWelcome) {
    await Notification.create({
      userId: ownerId,
      title: 'Welcome to HRMS',
      message: 'Your account is ready to use.',
      type: 'welcome',
      read: false
    })
  }

  if (mustChangePassword) {
    const passwordNotice = await Notification.findOne({
      userId: ownerId,
      type: 'password'
    })
    if (!passwordNotice) {
      await Notification.create({
        userId: ownerId,
        title: 'Password update required',
        message: 'Please change your password to secure your account.',
        type: 'password',
        read: false
      })
    }
  }

  const readCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000)
  return Notification.find({
    userId: ownerId,
    $or: [
      { read: false },
      { read: true, readAt: { $gte: readCutoff } },
      {
        read: true,
        readAt: { $exists: false },
        updatedAt: { $gte: readCutoff }
      }
    ]
  })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean()
}

export const markNotificationsReadService = async (
  userId: string,
  notificationId?: string
) => {
  const ownerId = new Types.ObjectId(userId)
  const filter =
    notificationId && Types.ObjectId.isValid(notificationId)
      ? { _id: new Types.ObjectId(notificationId), userId: ownerId }
      : { userId: ownerId, read: false }

  await Notification.updateMany(filter, {
    $set: { read: true, readAt: new Date() }
  })
  return getNotificationsService(userId, false)
}
