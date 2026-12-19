import { Types } from 'mongoose'
import type { ISystemSettings, IUserSettings } from './settings.interface.js'
import { SystemSettings, UserSettings } from './settings.model.js'

export const getSystemSettingsService = async () => {
  let settings = await SystemSettings.findOne()
  if (!settings) {
    settings = await SystemSettings.create({})
  }
  return settings
}

export const updateSystemSettingsService = async (
  payload: Partial<ISystemSettings>,
  userId?: string
) => {
  let settings = await SystemSettings.findOne()
  if (!settings) {
    settings = await SystemSettings.create({
      ...payload,
      updatedBy: userId ? new Types.ObjectId(userId) : null
    })
    return settings
  }

  Object.assign(settings, payload)
  if (userId) {
    settings.updatedBy = new Types.ObjectId(userId)
  }
  await settings.save()
  return settings
}

export const getUserSettingsService = async (userId: string) => {
  let settings = await UserSettings.findOne({
    userId: new Types.ObjectId(userId)
  })
  if (!settings) {
    settings = await UserSettings.create({
      userId: new Types.ObjectId(userId)
    })
  }
  return settings
}

export const updateUserSettingsService = async (
  userId: string,
  payload: Partial<IUserSettings>
) => {
  const { userId: _ignored, ...safePayload } = payload
  const settings = await UserSettings.findOneAndUpdate(
    { userId: new Types.ObjectId(userId) },
    { $set: safePayload },
    { new: true, upsert: true, runValidators: true }
  )
  return settings
}
