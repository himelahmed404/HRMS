import apiClient from "./api.client";

export interface AppNotification {
  _id: string;
  title: string;
  message: string;
  type: "welcome" | "password" | "info";
  read: boolean;
  readAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export const notificationsService = {
  get: () =>
    apiClient.get<{ success: boolean; data: AppNotification[] }>("/notifications"),

  markAllRead: () =>
    apiClient.patch<{ success: boolean; data: AppNotification[] }>("/notifications/read"),

  markRead: (notificationId: string) =>
    apiClient.patch<{ success: boolean; data: AppNotification[] }>(
      `/notifications/read/${notificationId}`
    ),
};
