"use client";

import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import settingsService, { SystemSettingsData } from "@/services/settings.service";

const ALL_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const DEFAULT_SYSTEM_SETTINGS: SystemSettingsData = {
  companyName: "EuITSols HRMS",
  companyEmail: "hr@company.com",
  companyPhone: "",
  companyAddress: "",
  workingHoursPerDay: 8,
  workDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  defaultAnnualLeaveDays: 15,
  defaultSickLeaveDays: 10,
  payrollCycleDay: 25,
  currency: "USD",
  timezone: "UTC",
};

export default function SystemSettingsPage() {
  const [form, setForm] = useState<SystemSettingsData>(DEFAULT_SYSTEM_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    settingsService
      .getSystemSettings()
      .then((res) => {
        if (res.data) {
          setForm({ ...DEFAULT_SYSTEM_SETTINGS, ...res.data });
        }
      })
      .catch(() => {
        setMessage({ type: "error", text: "Failed to load system settings." });
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleWorkDay = (day: string) => {
    setForm((prev) => ({
      ...prev,
      workDays: prev.workDays.includes(day)
        ? prev.workDays.filter((d) => d !== day)
        : [...prev.workDays, day],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await settingsService.updateSystemSettings(form);
      setMessage({ type: "success", text: "System settings updated successfully." });
    } catch {
      setMessage({
        type: "error",
        text: "Failed to update system settings. Admin access is required.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>System Settings | EuITSols HRMS</title>
      </Helmet>

      <div className="space-y-6 max-w-4xl">
        <div>
          <h2 className="text-xl font-bold text-slate-900">System Settings</h2>
          <p className="text-xs text-slate-500">
            Configure organization profile, work schedule, leave policies, and payroll cycle
          </p>
        </div>

        {message && (
          <div
            className={`px-4 py-3 rounded-xl text-sm border ${
              message.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {message.text}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6"
        >
          {loading ? (
            <p className="text-sm text-slate-500">Loading system settings...</p>
          ) : (
            <>
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">Company Profile</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      HR / Company Email
                    </label>
                    <input
                      type="email"
                      value={form.companyEmail}
                      onChange={(e) => setForm({ ...form, companyEmail: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={form.companyPhone}
                      onChange={(e) => setForm({ ...form, companyPhone: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Address
                    </label>
                    <input
                      type="text"
                      value={form.companyAddress}
                      onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Work Schedule & Policies
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Working Hours / Day
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={form.workingHoursPerDay}
                      onChange={(e) =>
                        setForm({ ...form, workingHoursPerDay: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Default Annual Leave (Days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.defaultAnnualLeaveDays}
                      onChange={(e) =>
                        setForm({ ...form, defaultAnnualLeaveDays: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Default Sick Leave (Days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.defaultSickLeaveDays}
                      onChange={(e) =>
                        setForm({ ...form, defaultSickLeaveDays: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Work Days
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ALL_DAYS.map((day) => {
                      const active = form.workDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleWorkDay(day)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                            active
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">Payroll & Locale</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Payroll Cycle Day (1-31)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={form.payrollCycleDay}
                      onChange={(e) =>
                        setForm({ ...form, payrollCycleDay: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Currency
                    </label>
                    <input
                      type="text"
                      value={form.currency}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Timezone
                    </label>
                    <input
                      type="text"
                      value={form.timezone}
                      onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save System Settings"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </>
  );
}
