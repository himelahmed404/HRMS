"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LuUsers,
  LuCalendarCheck,
  LuClock,
  LuCircleAlert,
  LuSearch,
  LuFingerprint,
  LuCreditCard,
  LuScanFace,
  LuRefreshCw,
} from "react-icons/lu";
import { attendanceService, AttendanceRosterRecord } from "@/services/attendance.service";
import type { AttendanceDevice } from "@/types/attendance.types";
import { useLanguage } from "@/context/LanguageContext";
import { useLocationSearch } from "@/hooks/useLocationSearch";

function formatTime(value: string | null, locale?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(minutes: number | null, t: (value: string) => string, locale?: string) {
  if (minutes === null) return "—";
  return `${Math.floor(minutes / 60).toLocaleString(locale)} ${t("hours")} ${new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 }).format(minutes % 60)} ${t("minutes")}`;
}

function statusLabel(status: string, t: (value: string) => string) {
  return t(status.replaceAll("_", " "));
}

export default function HRAttendanceView() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const locationSearch = useLocationSearch();
  const initialSearch = new URLSearchParams(locationSearch).get("search") ?? "";
  const [searchOverride, setSearchOverride] = useState<string | null>(null);
  const search = searchOverride ?? initialSearch;
  const [roster, setRoster] = useState<AttendanceRosterRecord[]>([]);
  const [devices, setDevices] = useState<AttendanceDevice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    const [rosterResult, deviceResult] = await Promise.allSettled([
      attendanceService.getRoster(),
      attendanceService.getDevices(),
    ]);

    const errors: string[] = [];
    if (rosterResult.status === "fulfilled") {
      setRoster(Array.isArray(rosterResult.value?.data) ? rosterResult.value.data : []);
    } else {
      setRoster([]);
      errors.push(rosterResult.reason instanceof Error ? rosterResult.reason.message : "Unable to load attendance roster.");
    }

    if (deviceResult.status === "fulfilled") {
      setDevices(Array.isArray(deviceResult.value?.data) ? deviceResult.value.data : []);
    } else {
      setDevices([]);
      errors.push(deviceResult.reason instanceof Error ? deviceResult.reason.message : "Unable to load attendance devices.");
    }
    setError(errors.join(" "));
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  const filteredRoster = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return roster;
    return roster.filter((record) =>
      [record.name, record.email, record.department, record.status]
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [roster, search]);

  const presentCount = roster.filter((record) => Boolean(record.checkIn) && record.status !== "on_leave").length;
  const lateCount = roster.filter((record) => record.status === "late").length;
  const absentCount = roster.filter((record) => record.status === "absent").length;
  const leaveCount = roster.filter((record) => record.status === "on_leave").length;
  const onlineDevices = devices.filter((device) => device.status === "online").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t("Company attendance")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("Today's employee attendance and registered devices.")}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsLoading(true);
            setError("");
            void loadData();
          }}
          disabled={isLoading}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50 sm:self-auto"
        >
          <LuRefreshCw className={isLoading ? "animate-spin" : ""} /> {t("Refresh")}
        </button>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{t(error)}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: t("Employees"), count: roster.length, icon: <LuUsers />, color: "text-slate-700" },
          { label: t("Checked in"), count: presentCount, icon: <LuCalendarCheck />, color: "text-emerald-600" },
          { label: t("Late arrivals"), count: lateCount, icon: <LuClock />, color: "text-amber-600" },
          { label: t("Absent"), count: absentCount, icon: <LuCircleAlert />, color: "text-rose-600" },
          { label: t("Approved leave"), count: leaveCount, icon: <LuCalendarCheck />, color: "text-sky-600" },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{metric.label}</p>
                <p className={`mt-2 text-2xl font-bold ${metric.color}`}>{isLoading ? "…" : metric.count.toLocaleString(locale)}</p>
              </div>
              <span className={`text-xl ${metric.color}`}>{metric.icon}</span>
            </div>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t("Attendance roster")}</h2>
            <p className="mt-1 text-xs text-slate-500">{t("Statuses are based on today's attendance, approved leave, and assigned shift.")}</p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder={t("Search employees")}
              value={search}
              onChange={(event) => setSearchOverride(event.target.value)}
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-sky-500"
            />
          </label>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-3">{t("Employee")}</th>
                <th className="px-3 py-3">{t("Department")}</th>
                <th className="px-3 py-3">{t("Check-in")}</th>
                <th className="px-3 py-3">{t("Check-out")}</th>
                <th className="px-3 py-3">{t("Break")}</th>
                <th className="px-3 py-3">{t("Effective")}</th>
                <th className="px-3 py-3">{t("Device / verification")}</th>
                <th className="px-3 py-3">{t("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRoster.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50">
                  <td className="px-3 py-3">
                    <p className="font-semibold text-slate-900">{record.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{record.email}</p>
                  </td>
                  <td className="px-3 py-3 text-slate-600">{record.department || "—"}</td>
                  <td className="px-3 py-3 text-slate-700">{formatTime(record.checkIn, locale)}</td>
                  <td className="px-3 py-3 text-slate-700">{formatTime(record.checkOut, locale)}</td>
                  <td className="px-3 py-3 text-slate-600">{record.breakMinutes === null ? "—" : `${record.breakMinutes.toLocaleString(locale)} ${t("minutes")}`}</td>
                  <td className="px-3 py-3 font-medium text-slate-800">{formatDuration(record.effectiveWorkedMinutes, t, locale)}</td>
                  <td className="px-3 py-3 text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      {record.verifyMode === "FINGERPRINT" && <LuFingerprint />}
                      {record.verifyMode === "RFID_CARD" && <LuCreditCard />}
                      {record.verifyMode === "FACE" && <LuScanFace />}
                      {record.deviceName || "—"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-1 font-semibold capitalize text-slate-700">
                      {statusLabel(record.status, t)}
                    </span>
                  </td>
                </tr>
              ))}
              {!isLoading && filteredRoster.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-400">
                    {search ? t("No employees match your search.") : t("No employee attendance data is available.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{t("Attendance devices")}</h2>
          <p className="text-xs text-slate-500">{onlineDevices.toLocaleString(locale)} {t("online")} / {devices.length.toLocaleString(locale)} {t("registered")}</p>
        </div>
        {devices.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">{t("No registered attendance devices.")}</p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {devices.map((device) => (
              <div key={device.deviceId} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{device.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{device.location} · {device.protocol}</p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">{device.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
