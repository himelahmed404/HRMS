import apiClient from "./api.client";
import { ApiResponse } from "@/types/api.types";

export type ResignationStatus = "pending" | "approved" | "rejected" | "withdrawn";

export interface ResignationRecord {
  _id: string;
  userId: string | { _id: string; name: string; email: string };
  reason: string;
  lastWorkingDate: string;
  noticePeriodDays: number;
  comments?: string;
  status: ResignationStatus;
  reviewNotes?: string;
  createdAt: string;
}

export const resignationService = {
  submit: (payload: {
    reason: string;
    lastWorkingDate: string;
    noticePeriodDays: number;
    comments?: string;
  }) => apiClient.post<ApiResponse<ResignationRecord>>("/resignations", payload),

  getMy: (page = 1, limit = 50) =>
    apiClient.get<ApiResponse<ResignationRecord[]>>("/resignations/my", {
      params: { page, limit },
    }),

  getAll: (page = 1, limit = 50) =>
    apiClient.get<ApiResponse<ResignationRecord[]>>("/resignations", {
      params: { page, limit },
    }),

  withdraw: (id: string) =>
    apiClient.patch<ApiResponse<ResignationRecord>>(`/resignations/${id}/withdraw`),
};

export default resignationService;
