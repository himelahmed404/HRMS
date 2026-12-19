import { apiClient } from './api.client';
import { ApiResponse } from '@/types/api.types';

export type LeaveTypePeriod = 'yearly' | 'monthly' | 'unlimited';

export interface LeaveTypePolicyData {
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

export interface LeaveBalanceEntryData {
  leaveTypeId: string;
  name: string;
  isPaid: boolean;
  period: LeaveTypePeriod;
  periodKey: string | null;
  total: number | null;
  remaining: number | null;
}

export type DurationType = 'Full Day' | 'First Half' | 'Second Half';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveBalanceData {
  _id?: string;
  employeeEmail: string;
  entries: LeaveBalanceEntryData[];
  casualRemaining: number;
  casualTotal: number;
  medicalRemaining: number;
  medicalTotal: number;
  earnedRemaining: number;
  earnedTotal: number;
}

export interface LeavePolicyData {
  leaveTypes: LeaveTypePolicyData[];
}

export interface LeaveWorkSchedule {
  offDay: number | null;
  shiftTitle: string | null;
}

export interface LeaveRequestPayload {
  employeeEmail?: string;
  employeeName?: string;
  leaveType: string;
  leaveTypeId?: string;
  startDate: string;
  endDate: string;
  durationType: DurationType;
  workingDays: number;
  reason: string;
  attachmentName?: string;
  attachmentUrl?: string;
  handoverPeer?: string;
  emergencyContact?: string;
}

export interface LeaveRequestRecord extends LeaveRequestPayload {
  _id: string;
  status: LeaveStatus;
  reviewerNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveRequestInput {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  durationType: DurationType;
  reason: string;
  attachmentName?: string;
  attachmentUrl?: string;
  handoverPeer?: string;
  emergencyContact?: string;
}

export const leaveService = {
  getPolicy: () =>
    apiClient.get<ApiResponse<LeavePolicyData>>('/leave/policy'),

  updatePolicy: (data: LeavePolicyData) =>
    apiClient.put<ApiResponse<LeavePolicyData>>('/leave/policy', data),

  /**
   * Get the authenticated employee's assigned shift and weekly off day
   */
  async getWorkSchedule() {
    return apiClient.get<ApiResponse<LeaveWorkSchedule>>('/leave/work-schedule');
  },

  /**
   * Get employee leave quota balances from MongoDB
   */
  async getBalances() {
    return apiClient.get<ApiResponse<LeaveBalanceData>>('/leave/balances');
  },

  /**
   * Submit a new leave request to MongoDB
   */
  async applyLeave(
    data: LeaveRequestInput
  ) {
    return apiClient.post<ApiResponse<{ request: LeaveRequestRecord; balance: LeaveBalanceData }>>(
      '/leave/apply',
      data
    );
  },

  /**
   * Get employee's submitted leave request history
   */
  async getMyRequests(page = 1, limit = 50) {
    return apiClient.get<ApiResponse<LeaveRequestRecord[]>>('/leave/my-requests', {
      params: { page, limit }
    });
  },
};

export default leaveService;
