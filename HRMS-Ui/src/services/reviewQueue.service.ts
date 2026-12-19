import apiClient from "./api.client";
import { ApiResponse } from "@/types/api.types";

export type ReviewQueueItemType = "leave" | "resignation" | "attendance-correction";

export const REVIEW_QUEUE_SEEN_EVENT = "hrms-review-queue-seen";
export const REVIEW_QUEUE_CHANGED_EVENT = "hrms-review-queue-changed";

export interface ReviewQueueItem {
  id: string;
  type: ReviewQueueItemType;
  title: string;
  requesterName: string;
  requesterEmail: string;
  details: string;
  submittedAt: string | null;
  status: string;
}

export const reviewQueueService = {
  getAll: (type?: ReviewQueueItemType, page = 1, limit = 50) =>
    apiClient.get<ApiResponse<ReviewQueueItem[]>>("/review-queue", {
      params: { type, page, limit },
    }),

  process: (
    type: ReviewQueueItemType,
    id: string,
    action: "approved" | "rejected" | "cancelled",
    reviewNotes?: string
  ) =>
    apiClient.post<ApiResponse<unknown>>(`/review-queue/${type}/${id}/process`, {
      action,
      reviewNotes,
    }),
};

export default reviewQueueService;
