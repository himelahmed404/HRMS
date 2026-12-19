"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LuCalendarDays, LuCalendarPlus, LuClock, LuRefreshCw } from "react-icons/lu";
import { attendanceService } from "@/services/attendance.service";
import type { AttendanceRecord, IPunchLog, PunchType } from "@/types/attendance.types";
import { useLanguage } from "@/context/LanguageContext";
import { useLocationSearch } from "@/hooks/useLocationSearch";
import LiveAttendanceClock from "./LiveAttendanceClock";

function formatTime(value?: string, locale?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(minutes: number | undefined, t: (value: string) => string, locale?: string) {
  if (minutes === undefined || minutes === null) return "—";
  const formattedMinutes = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 }).format(minutes % 60);
  return `${Math.floor(minutes / 60).toLocaleString(locale)} ${t("hours")} ${formattedMinutes} ${t("minutes")}`;
}

function getPunchLabel(punchType: PunchType, t: (value: string) => string) {
  return t(punchType);
}

function getStatusLabel(record: AttendanceRecord | undefined | null, t: (value: string) => string) {
  if (!record) return t("No attendance record");
  return t(record.status.replaceAll("_", " "));
}

function getSortedPunches(record?: AttendanceRecord | null): IPunchLog[] {
  return [...(record?.punches || [])].sort(
    (first, second) => new Date(first.punchTime).getTime() - new Date(second.punchTime).getTime()
  );
}

export default function AttendanceView() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const locationSearch = useLocationSearch();
  const queryDate = new URLSearchParams(locationSearch).get("date");
  const searchDate =
    queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate) ? queryDate : null;
  const [activeTabOverride, setActiveTabOverride] = useState<"today" | "history" | null>(null);
  const activeTab = activeTabOverride ?? (searchDate ? "history" : "today");
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPunching, setIsPunching] = useState(false);
  const [error, setError] = useState("");

  const loadAttendance = useCallback(async (month?: string) => {
    const [todayResult, historyResult] = await Promise.allSettled([
      attendanceService.getToday(),
      month ? attendanceService.getHistoryForMonth(month) : attendanceService.getHistory(),
    ]);

    if (todayResult.status === "fulfilled") {
      setTodayRecord(todayResult.value?.data || null);
    } else {
      setError(todayResult.reason instanceof Error ? todayResult.reason.message : "Unable to load today's attendance.");
    }

    if (historyResult.status === "fulfilled") {
      setHistory(Array.isArray(historyResult.value?.data) ? historyResult.value.data : []);
    } else {
      setError((current) =>
        [current, historyResult.reason instanceof Error ? historyResult.reason.message : "Unable to load attendance history."]
          .filter(Boolean)
          .join(" ")
      );
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadAttendance(searchDate?.slice(0, 7)));
  }, [loadAttendance, searchDate]);

  const visibleHistory = searchDate
    ? history.filter((record) => record.date === searchDate)
    : history;

  const punches = useMemo(() => getSortedPunches(todayRecord), [todayRecord]);
  const lastPunch = punches[punches.length - 1];
  const isCheckedIn = Boolean(todayRecord?.firstCheckIn);
  const isCheckedOut = Boolean(todayRecord?.lastCheckOut);
  const isBreakActive = lastPunch?.punchType === "BREAK_START";
  const canCheckIn = !isCheckedIn && !isLoading;

  const handlePunch = async (punchType: PunchType) => {
    setIsPunching(true);
    setError("");
    try {
      const response = await attendanceService.pushLivePunch(punchType);
      if (!response?.data) {
        throw new Error("The attendance service did not return the saved record.");
      }
      setTodayRecord(response.data);
      const historyResponse = searchDate
        ? await attendanceService.getHistoryForMonth(searchDate.slice(0, 7))
        : await attendanceService.getHistory();
      setHistory(Array.isArray(historyResponse?.data) ? historyResponse.data : []);
    } catch (punchError) {
      setError(punchError instanceof Error ? punchError.message : "Unable to record attendance.");
    } finally {
      setIsPunching(false);
    }
  };

  const dayStatus = t(isCheckedOut ? "Checked out" : isBreakActive ? "On break" : isCheckedIn ? "Working" : "Not checked in");

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <LiveAttendanceClock
        attendanceDate={todayRecord?.date}
        isLate={todayRecord?.isLate}
        lateByMinutes={todayRecord?.lateByMinutes}
      />
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t("Attendance")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("Review your recorded attendance and punches.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/leave-request"
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-700"
          >
            <LuCalendarPlus />
            {t("Request leave")}
          </Link>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setError("");
              void loadAttendance(searchDate?.slice(0, 7));
            }}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            <LuRefreshCw className={isLoading ? "animate-spin" : ""} />
            {t("Refresh")}
          </button>
        </div>
      </header>

      <nav className="flex gap-6 border-b border-slate-200">
        {(["today", "history"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTabOverride(tab)}
            className={`border-b-2 pb-3 text-sm font-semibold capitalize ${
              activeTab === tab ? "border-sky-600 text-sky-700" : "border-transparent text-slate-500"
            }`}
          >
            {t(tab)}
          </button>
        ))}
      </nav>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t(error)}
        </p>
      )}

      {activeTab === "today" ? (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {new Date().toLocaleDateString(locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <h2 className="mt-1 text-xl font-bold capitalize text-slate-900">{dayStatus}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {todayRecord ? `${t("Attendance status")}: ${getStatusLabel(todayRecord, t)}` : t("No attendance record for today.")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!isCheckedIn && (
                <button
                  type="button"
                  disabled={!canCheckIn || isPunching}
                  onClick={() => void handlePunch("CHECK_IN")}
                  className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {isPunching ? t("Saving...") : t("Check in")}
                </button>
              )}
              {isCheckedIn && !isCheckedOut && (
                <>
                  <button
                    type="button"
                    disabled={isPunching}
                    onClick={() => void handlePunch(isBreakActive ? "BREAK_END" : "BREAK_START")}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
                  >
                    {isBreakActive ? t("Resume work") : t("Start break")}
                  </button>
                  <button
                    type="button"
                    disabled={isPunching || isBreakActive}
                    onClick={() => void handlePunch("CHECK_OUT")}
                    className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {t("Check out")}
                  </button>
                </>
              )}
            </div>
          </div>

          {isLoading ? (
            <p className="py-8 text-center text-sm text-slate-400">{t("Loading today's attendance...")}</p>
          ) : todayRecord ? (
            <>
              <div className="grid gap-4 border-y border-slate-100 py-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">{t("Check-in")}</p>
                  <p className="mt-1 font-semibold text-slate-900">{formatTime(todayRecord.firstCheckIn, locale)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{t("Check-out")}</p>
                  <p className="mt-1 font-semibold text-slate-900">{formatTime(todayRecord.lastCheckOut, locale)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{t("Effective time")}</p>
                  <p className="mt-1 font-semibold text-slate-900">{formatDuration(todayRecord.effectiveWorkedMinutes, t, locale)}</p>
                </div>
              </div>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <p className="text-slate-600">{t("Shift")}: <span className="font-medium text-slate-900">{todayRecord.shiftName || t("Not recorded")}</span></p>
                <p className="text-slate-600">{t("Scheduled hours")}: <span className="font-medium text-slate-900">{todayRecord.scheduledStart || "—"} – {todayRecord.scheduledEnd || "—"}</span></p>
                <p className="text-slate-600">{t("Break duration")}: <span className="font-medium text-slate-900">{new Intl.NumberFormat(locale).format(todayRecord.totalBreakMinutes ?? 0)} {t("minutes")}</span></p>
                <p className="text-slate-600">{t("Last device")}: <span className="font-medium text-slate-900">{todayRecord.lastDeviceName || t("Not recorded")}</span></p>
              </div>
              <div className="border-t border-slate-100 pt-4">
                <h3 className="mb-3 text-sm font-bold text-slate-900">{t("Recorded punches")}</h3>
                {punches.length === 0 ? (
                  <p className="text-sm text-slate-400">{t("No punches recorded.")}</p>
                ) : (
                  <ol className="divide-y divide-slate-100">
                    {punches.map((punch, index) => (
                      <li key={punch._id || `${punch.punchTime}-${index}`} className="flex justify-between gap-4 py-3 text-sm">
                        <span className="font-medium text-slate-800">{getPunchLabel(punch.punchType, t)}</span>
                        <span className="text-slate-500">{formatTime(punch.punchTime, locale)} · {punch.deviceName || punch.deviceId}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          ) : (
            <div className="py-8 text-center">
              <LuCalendarDays className="mx-auto text-2xl text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">{t("No attendance entry has been recorded today.")}</p>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <LuClock className="text-sky-600" />
            <h2 className="text-lg font-bold text-slate-900">{t("Attendance history")}</h2>
          </div>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-slate-400">{t("Loading attendance history...")}</p>
          ) : visibleHistory.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              {searchDate ? `${t("No attendance record found for")} ${searchDate}.` : t("No attendance records found.")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">{t("Date")}</th>
                    <th className="py-3 pr-4">{t("Check-in")}</th>
                    <th className="py-3 pr-4">{t("Check-out")}</th>
                    <th className="py-3 pr-4">{t("Break")}</th>
                    <th className="py-3 pr-4">{t("Effective")}</th>
                    <th className="py-3">{t("Status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleHistory.map((record) => (
                    <tr key={record._id || record.date} className="border-b border-slate-100">
                      <td className="py-3 pr-4 text-slate-800">{record.date}</td>
                      <td className="py-3 pr-4 text-slate-600">{formatTime(record.firstCheckIn, locale)}</td>
                      <td className="py-3 pr-4 text-slate-600">{formatTime(record.lastCheckOut, locale)}</td>
                      <td className="py-3 pr-4 text-slate-600">{new Intl.NumberFormat(locale).format(record.totalBreakMinutes ?? 0)} {t("minutes")}</td>
                      <td className="py-3 pr-4 text-slate-600">{formatDuration(record.effectiveWorkedMinutes, t, locale)}</td>
                      <td className="py-3 capitalize text-slate-700">{getStatusLabel(record, t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
