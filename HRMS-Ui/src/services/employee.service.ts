import apiClient from "./api.client";
import { ApiResponse } from "@/types/api.types";
import {
  EmployeeRecord,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  EmployeeFilterParams
} from "@/types/employee.types";

export const employeeService = {
  getAll: (params?: EmployeeFilterParams) =>
    apiClient.get<ApiResponse<EmployeeRecord[]>>("/employees", { params }).catch(() => ({
      success: true,
      data: [] as EmployeeRecord[],
    })),

  getById: (id: string) =>
    apiClient.get<ApiResponse<EmployeeRecord>>(`/employees/${id}`).catch(() => ({
      success: false,
      message: "Employee not found",
    })),

  create: (data: CreateEmployeeInput) =>
    apiClient.post<ApiResponse<EmployeeRecord>>("/employees", data),

  update: (id: string, data: UpdateEmployeeInput) =>
    apiClient.put<ApiResponse<EmployeeRecord>>(`/employees/${id}`, data),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<{ message: string; id: string }>>(`/employees/${id}`),
};

export default employeeService;
