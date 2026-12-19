export interface EmployeeRecord {
  _id: string;
  name: string;
  email: string;
  role: string;
  status: 'active' | 'disabled' | string;
  department?: {
    _id?: string;
    dept_id?: string;
    name?: string;
    description?: string;
    status?: string;
  } | null;
  shift?: {
    _id?: string;
    shiftTitle?: string;
    startAt?: string;
    endAt?: string;
    offDay?: number;
  } | null;
  departmentHistory?: Array<{
    _id?: string;
    dept_id?: string;
    status?: string;
    createdAt?: string;
    department?: string | {
      name?: string;
      dept_id?: string;
    } | null;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmployeeActivityData {
  employee: EmployeeRecord;
  stats: {
    attendance: {
      totalDays: number;
      presentDays: number;
      absentDays: number;
      lateDays: number;
      halfDays: number;
      undertimeDays: number;
      overtimeDays: number;
      onTargetDays: number;
      totalWorkedMinutes: number;
    };
    leaves: {
      totalRequests: number;
      requestedDays: number;
      pending: number;
      approved: number;
      rejected: number;
      approvedDays: number;
      balance: {
        entries: Array<{
          leaveTypeId: string;
          name: string;
          isPaid: boolean;
          period: "yearly" | "monthly" | "unlimited";
          periodKey: string | null;
          total: number | null;
          remaining: number | null;
        }>;
        casualRemaining: number;
        casualTotal: number;
        medicalRemaining: number;
        medicalTotal: number;
        earnedRemaining: number;
        earnedTotal: number;
      } | null;
    };
    tasks: {
      total: number;
      completed: number;
      open: number;
      completionRate: number;
    };
  };
  attendance: Array<{
    _id: string;
    date: string;
    status: string;
    effectiveWorkedMinutes?: number;
  }>;
  leaves: Array<{
    _id: string;
    leaveType: string;
    reason: string;
    status: string;
    startDate: string;
    endDate: string;
    workingDays: number;
  }>;
  absences: Array<{
    _id: string;
    date: string;
  }>;
}

export interface CreateEmployeeInput {
  name: string;
  email: string;
  password: string;
  role?: string;
  dept_id?: string;
  shiftId?: string;
  status?: 'active' | 'disabled';
}

export interface UpdateEmployeeInput {
  name?: string;
  role?: string;
  status?: 'active' | 'disabled';
  dept_id?: string;
  shiftId?: string;
}

export interface EmployeeFilterParams extends Record<string, string | number | boolean | undefined> {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  status?: string;
  dept_id?: string;
  shiftId?: string;
}

