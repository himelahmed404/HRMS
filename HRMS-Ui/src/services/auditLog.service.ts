import apiClient from "./api.client";
import { ApiResponse } from "@/types/api.types";
import { AuditLogRecord, AuditLogFilterParams } from "@/types/auditLog.types";

export const auditLogService = {
  getAll: (params?: AuditLogFilterParams) =>
    apiClient.get<ApiResponse<AuditLogRecord[]>>("/audit-logs", { params }).catch(() => ({
      success: true,
      data: [] as AuditLogRecord[],
    })),

  getById: (id: string) =>
    apiClient.get<ApiResponse<AuditLogRecord>>(`/audit-logs/${id}`).catch(() => ({
      success: false,
      message: "Audit log entry not found",
    })),
};

export default auditLogService;

