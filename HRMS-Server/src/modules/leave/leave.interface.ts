import type { Types } from 'mongoose';

export type LeaveTypePeriod = 'yearly' | 'monthly' | 'unlimited';

export interface ILeaveTypePolicy {
  id: string;
  name: string;
  isPaid: boolean;
  allowance: number;
  period: LeaveTypePeriod;
  requestDaysBefore: number;
  requestDaysAfter: number;
  noRequestRestrictions: boolean;
  active: boolean;
}

export interface ILeavePeriodDays {
  periodKey: string;
  days: number;
}

export type DurationType = 'Full Day' | 'First Half' | 'Second Half';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface ILeaveRequest {
  _id?: string | undefined;
  employeeEmail: string;
  employeeName: string;
  leaveType: string;
  leaveTypeId?: string | undefined;
  startDate: string;
  endDate: string;
  durationType: DurationType;
  workingDays: number;
  reason: string;
  attachmentName?: string | undefined;
  attachmentUrl?: string | undefined;
  handoverPeer?: string | undefined;
  emergencyContact?: string | undefined;
  status: LeaveStatus;
  reviewerNote?: string | undefined;
  reviewedBy?: Types.ObjectId | undefined;
  reviewedAt?: Date | undefined;
  balanceDeductedDays?: number | undefined;
  periodUsage?: ILeavePeriodDays[] | undefined;
  balanceReservations?: ILeavePeriodDays[] | undefined;
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
}

export interface ILeaveBalance {
  _id?: string | undefined;
  employeeEmail: string;
  casualRemaining: number;
  casualTotal: number;
  medicalRemaining: number;
  medicalTotal: number;
  earnedRemaining: number;
  earnedTotal: number;
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
}

export interface ILeavePolicy {
  key: 'organization';
  leaveTypes: ILeaveTypePolicy[];
  casualTotal?: number | undefined;
  medicalTotal?: number | undefined;
  earnedTotal?: number | undefined;
  paidLeaveNoticeDays?: number | undefined;
  updatedBy?: Types.ObjectId | undefined;
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
}

export interface ILeaveBalanceEntry {
  _id?: string | undefined;
  employeeEmail: string;
  leaveTypeId: string;
  periodKey: string;
  total: number;
  remaining: number;
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
}
