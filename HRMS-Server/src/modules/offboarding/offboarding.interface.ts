import { Types } from 'mongoose'

export interface IOffboardingChecklist {
  assetsReturned: boolean
  finalPayrollSettled: boolean
  exitInterviewCompleted: boolean
  accountDeactivated: boolean
}

export interface IOffboarding {
  userId: Types.ObjectId
  resignationId?: Types.ObjectId | null
  lastWorkingDate: Date
  status: 'in_progress' | 'completed'
  checklist: IOffboardingChecklist
  notes?: string
  completedAt?: Date | null
  updatedBy?: Types.ObjectId | null
}
