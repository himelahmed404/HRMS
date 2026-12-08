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
  createdAt?: string;
  updatedAt?: string;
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
}

