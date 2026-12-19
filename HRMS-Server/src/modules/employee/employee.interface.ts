export interface CreateEmployeeDTO {
  name: string
  email: string
  password: string
  role?: string
  dept_id?: string
  shiftId?: string
  status?: 'active' | 'disabled'
}

export interface UpdateEmployeeDTO {
  name?: string
  role?: string
  status?: 'active' | 'disabled'
  dept_id?: string
  shiftId?: string
}

export interface EmployeeQueryOptions {
  page?: number
  limit?: number
  search?: string
  role?: string
  status?: string
  dept_id?: string
  shiftId?: string
}

export interface EmployeeSummary {
  _id: string
  name: string
  email: string
  role: string
  status: 'active' | 'disabled'
  department?: {
    dept_id?: string
    name?: string
  } | null
  shift?: {
    _id?: string
    shiftTitle?: string
    startAt?: string
    endAt?: string
  } | null
  createdAt?: Date
  updatedAt?: Date
}

