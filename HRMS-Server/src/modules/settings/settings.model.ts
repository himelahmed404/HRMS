import { Schema, model } from 'mongoose'
import type { ISystemSettings, IUserSettings } from './settings.interface.js'

const systemSettingsSchema = new Schema<ISystemSettings>(
  {
    companyName: { type: String, default: 'EuITSols HRMS', trim: true },
    companyEmail: { type: String, default: 'hr@company.com', trim: true },
    companyPhone: { type: String, default: '', trim: true },
    companyAddress: { type: String, default: '', trim: true },
    workingHoursPerDay: { type: Number, default: 8, min: 1, max: 24 },
    workDays: {
      type: [String],
      default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
    },
    defaultAnnualLeaveDays: { type: Number, default: 15, min: 0 },
    defaultSickLeaveDays: { type: Number, default: 10, min: 0 },
    payrollCycleDay: { type: Number, default: 25, min: 1, max: 31 },
    currency: { type: String, default: 'USD', trim: true },
    timezone: { type: String, default: 'UTC', trim: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
)

const userSettingsSchema = new Schema<IUserSettings>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true
    },
    emailNotifications: { type: Boolean, default: true },
    pushNotifications: { type: Boolean, default: true },
    language: { type: String, default: 'en', trim: true },
    dateFormat: { type: String, default: 'YYYY-MM-DD', trim: true }
  },
  { timestamps: true }
)

export const SystemSettings = model<ISystemSettings>(
  'SystemSettings',
  systemSettingsSchema
)
export const UserSettings = model<IUserSettings>(
  'UserSettings',
  userSettingsSchema
)
