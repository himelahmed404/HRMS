import apiClient from "./api.client";
import { ApiResponse } from "@/types/api.types";

export interface OffboardingChecklist {
  assetsReturned: boolean;
  finalPayrollSettled: boolean;
  exitInterviewCompleted: boolean;
  accountDeactivated: boolean;
}

export interface OffboardingRecord {
  _id: string;
  userId: string | { _id: string; name: string; email: string };
  lastWorkingDate: string;
  status: "in_progress" | "completed";
  checklist: OffboardingChecklist;
  notes?: string;
  completedAt?: string | null;
  createdAt: string;
}

export const offboardingService = {
  getAll: (page = 1, limit = 50) =>
    apiClient.get<ApiResponse<OffboardingRecord[]>>("/offboarding", {
      params: { page, limit },
    }),

  updateChecklist: (
    id: string,
    checklist: Partial<OffboardingChecklist>,
    notes?: string
  ) =>
    apiClient.patch<ApiResponse<OffboardingRecord>>(
      `/offboarding/${id}/checklist`,
      { checklist, notes }
    ),
};

export default offboardingService;
