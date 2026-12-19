import type { Types } from 'mongoose'

export type AuditAction =
  | 'EMPLOYEE_CREATED'
  | 'EMPLOYEE_UPDATED'
  | 'EMPLOYEE_DEACTIVATED'
  | 'EMPLOYEE_ACTIVATED'
  | 'ROLE_CREATED'
  | 'ROLE_UPDATED'
  | 'ROLE_DELETED'
  | 'ROLE_RESTORED'
  | 'DEPARTMENT_CREATED'
  | 'DEPARTMENT_UPDATED'
  | 'DEPARTMENT_DELETED'
  | 'EMPLOYEE_TRANSFERRED'
  | 'SHIFT_CREATED'
  | 'SHIFT_UPDATED'
  | 'SHIFT_DELETED'
  | 'HOLIDAY_CREATED'
  | 'ASSET_CREATED'
  | 'ASSET_DELETED'
  | string

export interface AuditLogInterface {
  _id?: Types.ObjectId
  actorId?: Types.ObjectId | string
  actorEmail: string
  actorRole: string
  action: AuditAction
  targetResource: string
  targetId?: string
  details?: Record<string, any>
  ipAddress?: string
  createdAt?: Date
  updatedAt?: Date
}

export interface IAuditLogQueryOptions {
  limit?: number
  page?: number
  skip?: number
  action?: string
  actorEmail?: string
  targetResource?: string
  startDate?: string
  endDate?: string
}

