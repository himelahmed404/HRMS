import { Types } from 'mongoose'

export interface ISystemSettings {
  companyName: string
  companyEmail: string
  companyPhone: string
  companyAddress: string
  workingHoursPerDay: number
  workDays: string[]
  defaultAnnualLeaveDays: number
  defaultSickLeaveDays: number
  payrollCycleDay: number
  currency: string
  timezone: string
  updatedBy?: Types.ObjectId | null
}

export interface IUserSettings {
  userId: Types.ObjectId
  emailNotifications: boolean
  pushNotifications: boolean
  language: string
  dateFormat: string
}
