import apiClient from "./api.client";
import { ApiResponse } from "@/types/api.types";

export interface SystemSettingsData {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  companyAddress: string;
  workingHoursPerDay: number;
  workDays: string[];
  defaultAnnualLeaveDays: number;
  defaultSickLeaveDays: number;
  payrollCycleDay: number;
  currency: string;
  timezone: string;
}

export interface UserSettingsData {
  language: string;
  dateFormat: string;
}

export const settingsService = {
  getSystemSettings: () =>
    apiClient.get<ApiResponse<SystemSettingsData>>("/settings/system"),

  updateSystemSettings: (payload: Partial<SystemSettingsData>) =>
    apiClient.put<ApiResponse<SystemSettingsData>>("/settings/system", payload),

  getUserSettings: () =>
    apiClient.get<ApiResponse<UserSettingsData>>("/settings/user"),

  updateUserSettings: (payload: Partial<UserSettingsData>) =>
    apiClient.put<ApiResponse<UserSettingsData>>("/settings/user", payload),
};

export default settingsService;
