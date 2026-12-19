"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { attendanceService } from "@/services/attendance.service";
import { leaveService, LeaveBalanceData, LeaveRequestRecord } from "@/services/leave.service";
import { useTasks } from "@/context/TaskContext";
import type { AttendanceRecord } from "@/types/attendance.types";
import {
  getCalendarDateKey,
  getShiftWeekday,
  getWeekdayName,
  parseDateOnly,
} from "@/utils/workSchedule";
import { LuChevronLeft, LuChevronRight, LuClock } from "react-icons/lu";
import { useLanguage } from "@/context/LanguageContext";

function getApprovedLeaveDateKeys(
  requests: LeaveRequestRecord[],
  year: number,
  month: number,
  offDay: number | null
) {
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0);
  const dates = new Set<string>();

  for (const request of requests) {
    if (request.status !== "APPROVED") continue;
    const [startYear, startMonth, startDay] = request.startDate.slice(0, 10).split("-").map(Number);
    const [endYear, endMonth, endDay] = request.endDate.slice(0, 10).split("-").map(Number);
    if (!startYear || !startMonth || !startDay || !endYear || !endMonth || !endDay) continue;

    const start = new Date(startYear, startMonth - 1, startDay);
    const end = new Date(endYear, endMonth - 1, endDay);
    if (start > monthEnd || end < monthStart) continue;

    const date = new Date(Math.max(start.getTime(), monthStart.getTime()));
    const lastDate = new Date(Math.min(end.getTime(), monthEnd.getTime()));
    while (date <= lastDate) {
      if (offDay === null || offDay !== getShiftWeekday(date)) {
        dates.add(getCalendarDateKey(date));
      }
      date.setDate(date.getDate() + 1);
    }
  }
  return dates;
}

function getStatusClass(status?: string) {
  if (status === "late" || status === "undertime" || status === "half_day") {
    return "bg-amber-100 text-amber-800";
  }
  if (status === "absent") return "bg-rose-100 text-rose-800";
  if (status === "present" || status === "on_target" || status === "overtime") {
    return "bg-emerald-100 text-emerald-800";
  }
  return "text-slate-600 hover:bg-slate-100";
}

function formatTime(value?: string, locale?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(minutes: number | undefined, hourLabel: string, minuteLabel: string) {
  if (minutes === undefined || minutes === null) return "—";
  return `${Math.floor(minutes / 60)}${hourLabel} ${String(minutes % 60).padStart(2, "0")}${minuteLabel}`;
}

type WeeklyActivity = {
  label: string;
  startDay: number;
  endDay: number;
  attendance: number;
  late: number;
  absent: number;
  leave: number;
};

const ACTIVITY_SERIES = [
  { key: "attendance", label: "Attendance days", color: "bg-sky-500" },
  { key: "late", label: "Late arrivals", color: "bg-amber-500" },
  { key: "absent", label: "Absent days", color: "bg-rose-500" },
  { key: "leave", label: "Approved leave", color: "bg-violet-500" },
] as const;

export default function EmployeeDashboard() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const numberFormat = new Intl.NumberFormat(locale);
  const { user } = useAuth();
  const { activeCount, completedCount, isLoading: tasksLoading, error: taskError } = useTasks();
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord | null>(null);
  const [todayAttendanceError, setTodayAttendanceError] = useState("");
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalanceData | null>(null);
  const [leaveBalanceError, setLeaveBalanceError] = useState("");
  const [isLoadingLeaveBalance, setIsLoadingLeaveBalance] = useState(true);
  const [calendarData, setCalendarData] = useState<{ month: string; records: AttendanceRecord[] } | null>(null);
  const [approvedLeaveData, setApprovedLeaveData] = useState<{ month: string; requests: LeaveRequestRecord[] } | null>(null);
  const [calendarErrorData, setCalendarErrorData] = useState<{ month: string; message: string } | null>(null);
  const [leaveErrorData, setLeaveErrorData] = useState<{ month: string; message: string } | null>(null);
  const [scheduleState, setScheduleState] = useState<{
    userId: string | undefined;
    workSchedule: { offDay: number | null; shiftTitle: string | null } | null;
    error: string;
  } | null>(null);
  const currentScheduleState =
    scheduleState && scheduleState.userId === user?.id ? scheduleState : null;
  const workSchedule = currentScheduleState?.workSchedule ?? null;
  const scheduleError = currentScheduleState?.error ?? "";
  const isLoadingSchedule = currentScheduleState === null;

  const monthKey = `${visibleMonth.getFullYear()}-${String(visibleMonth.getMonth() + 1).padStart(2, "0")}`;
  const calendarAttendance = calendarData?.month === monthKey ? calendarData.records : [];
  const approvedLeaveRequests = approvedLeaveData?.month === monthKey ? approvedLeaveData.requests : [];
  const calendarError = calendarErrorData?.month === monthKey ? calendarErrorData.message : "";
  const leaveError = leaveErrorData?.month === monthKey ? leaveErrorData.message : "";

  const loadCalendarData = useCallback(async () => {
    const [attendanceResult, leaveResult, todayResult, balanceResult] = await Promise.allSettled([
      attendanceService.getHistoryForMonth(monthKey),
      leaveService.getMyRequests(),
      attendanceService.getToday(),
      leaveService.getBalances(),
    ]);

    if (attendanceResult.status === "fulfilled") {
      setCalendarData({
        month: monthKey,
        records: Array.isArray(attendanceResult.value?.data) ? attendanceResult.value.data : [],
      });
      setCalendarErrorData({ month: monthKey, message: "" });
    } else {
      setCalendarErrorData({
        month: monthKey,
        message: attendanceResult.reason instanceof Error
          ? attendanceResult.reason.message
          : "Unable to load attendance for this month.",
      });
    }

    if (leaveResult.status === "fulfilled") {
      setApprovedLeaveData({
        month: monthKey,
        requests: Array.isArray(leaveResult.value?.data) ? leaveResult.value.data : [],
      });
      setLeaveErrorData({ month: monthKey, message: "" });
    } else {
      setLeaveErrorData({
        month: monthKey,
        message: leaveResult.reason instanceof Error
          ? leaveResult.reason.message
          : "Unable to load leave requests.",
      });
    }

    if (todayResult.status === "fulfilled") {
      setTodayAttendance(todayResult.value?.data || null);
      setTodayAttendanceError("");
    } else {
      setTodayAttendanceError(
        todayResult.reason instanceof Error ? todayResult.reason.message : "Unable to load today's attendance."
      );
    }

    if (balanceResult.status === "fulfilled" && balanceResult.value?.data) {
      setLeaveBalance(balanceResult.value.data);
      setLeaveBalanceError("");
    } else if (balanceResult.status === "rejected") {
      setLeaveBalance(null);
      setLeaveBalanceError(
        balanceResult.reason instanceof Error
          ? balanceResult.reason.message
          : "Unable to load leave balances."
      );
    } else {
      setLeaveBalance(null);
      setLeaveBalanceError("Leave balance data is unavailable.");
    }
    setIsLoadingLeaveBalance(false);
  }, [monthKey]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (active && document.visibilityState === "visible") {
        await loadCalendarData();
      }
    };
    void load();
    const interval = window.setInterval(() => void load(), 60_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", load);
    };
  }, [loadCalendarData]);

  useEffect(() => {
    let active = true;
    const userId = user?.id;
    leaveService.getWorkSchedule()
      .then((response) => {
        if (!active) return;
        if (!response.data) throw new Error("Assigned shift schedule is unavailable.");
        setScheduleState({ userId, workSchedule: response.data, error: "" });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setScheduleState({
          userId,
          workSchedule: null,
          error: error instanceof Error ? error.message : "Unable to load the assigned shift schedule.",
        });
      })
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    const updateDate = () => setCurrentDate(new Date());
    updateDate();
    const interval = window.setInterval(updateDate, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarDays = Array.from(
    { length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 },
    (_, index) => {
      const date = new Date(year, month, index - firstWeekday + 1);
      return { date, key: getCalendarDateKey(date), isCurrentMonth: date.getMonth() === month };
    }
  );
  const attendanceByDate = new Map(calendarAttendance.map((record) => [record.date, record.status]));
  const approvedLeaveDateKeys = getApprovedLeaveDateKeys(
    approvedLeaveRequests,
    year,
    month,
    workSchedule?.offDay ?? null
  );
  const todayKey = getCalendarDateKey(currentDate);
  const selectedKey = getCalendarDateKey(selectedDate);
  const isTodayOnLeave = getApprovedLeaveDateKeys(
    approvedLeaveData?.requests || [],
    currentDate.getFullYear(),
    currentDate.getMonth(),
    workSchedule?.offDay ?? null
  ).has(todayKey);
  const isTodayWeeklyOff = workSchedule?.offDay === getShiftWeekday(currentDate);
  const todayStatus = todayAttendance
    ? todayAttendance.status.replaceAll("_", " ")
    : isTodayOnLeave
      ? "Approved leave"
      : isTodayWeeklyOff
        ? "Weekly off"
        : "No attendance record";
  const monthLabel = visibleMonth.toLocaleDateString(locale, { month: "long", year: "numeric" });
  const monthLateCount = calendarAttendance.filter((record) => record.status === "late").length;
  const monthAttendanceCount = calendarAttendance.filter((record) => record.status !== "absent").length;
  const selectedStatus = attendanceByDate.get(selectedKey);
  const selectedIsLeave = approvedLeaveDateKeys.has(selectedKey);
  const selectedIsWeeklyOff = workSchedule?.offDay === getShiftWeekday(selectedDate);
  const approvedLeaveDays = approvedLeaveDateKeys.size;
  const weeklyActivity: WeeklyActivity[] = Array.from(
    { length: calendarDays.length / 7 },
    (_, index) => {
      const startDay = Math.max(1, index * 7 - firstWeekday + 1);
      return {
        label: `${t("Week")} ${index + 1}`,
        startDay,
        endDay: Math.min(daysInMonth, (index + 1) * 7 - firstWeekday),
        attendance: 0,
        late: 0,
        absent: 0,
        leave: 0,
      };
    }
  );
  for (const record of calendarAttendance) {
    if (!record.date.startsWith(monthKey)) continue;
    const day = Number(record.date.slice(8, 10));
    const week = weeklyActivity[Math.floor((day + firstWeekday - 1) / 7)];
    if (!week || day < 1 || day > daysInMonth) continue;
    if (record.status === "absent") week.absent += 1;
    else week.attendance += 1;
    if (record.status === "late") week.late += 1;
  }
  for (const dateKey of approvedLeaveDateKeys) {
    const day = Number(dateKey.slice(8, 10));
    const week = weeklyActivity[Math.floor((day + firstWeekday - 1) / 7)];
    if (week && day >= 1 && day <= daysInMonth) week.leave += 1;
  }
  const chartMax = Math.max(
    1,
    ...weeklyActivity.flatMap((week) => ACTIVITY_SERIES.map(({ key }) => week[key]))
  );
  const chartTicks = chartMax >= 4
    ? [chartMax, Math.round(chartMax / 2), 0]
    : [chartMax, 0];
  const hasMonthlyActivity = weeklyActivity.some((week) =>
    ACTIVITY_SERIES.some(({ key }) => week[key] > 0)
  );

  const changeMonth = (offset: number) => {
    const nextMonth = new Date(year, month + offset, 1);
    const lastDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate();
    setVisibleMonth(nextMonth);
    setSelectedDate(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), Math.min(selectedDate.getDate(), lastDay)));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(today);
    void loadCalendarData();
  };

  const attendanceSorted = useMemo(
    () => [...calendarAttendance].sort((a, b) => b.date.localeCompare(a.date)),
    [calendarAttendance]
  );
  const employeeFirstName = user?.name?.trim().split(/\s+/)[0] || "";
  const greeting = employeeFirstName ? `${t("Hello,")} ${employeeFirstName}` : t("Hello");
  const leaveBalanceCards = (leaveBalance?.entries ?? []).map((entry) => ({
    title: t(entry.name),
    description:
      entry.periodKey
        ? `${t(entry.period === "yearly" ? "Current year" : "Current month")}: ${entry.periodKey}`
        : t("No balance limit"),
    remaining: entry.remaining,
    total: entry.total,
    color: entry.isPaid ? "text-sky-700" : "text-amber-700",
  }));

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{greeting}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("Your attendance, leave, and task activity.")}</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
          <LuClock className="text-slate-500" />
          {currentDate.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("Today's attendance")}</p>
          <p className="mt-2 text-xl font-bold capitalize text-slate-900">{t(todayStatus)}</p>
          {todayAttendance ? (
            <p className="mt-2 text-xs text-slate-500">
              {t("Check-in")} {formatTime(todayAttendance.firstCheckIn, locale)} · {t("Check-out")} {formatTime(todayAttendance.lastCheckOut, locale)}
            </p>
          ) : isTodayOnLeave || isTodayWeeklyOff ? null : (
            <p className="mt-2 text-xs text-slate-500">{t("No attendance punch has been recorded today.")}</p>
          )}
          {todayAttendanceError && <p role="alert" className="mt-2 text-xs text-rose-600">{t(todayAttendanceError)}</p>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("Calendar month")}</p>
          <div className="mt-2 flex gap-5">
            <p className="text-sm text-slate-600"><strong className="text-xl text-slate-900">{numberFormat.format(monthAttendanceCount)}</strong><br />{t("Attendance days")}</p>
            <p className="text-sm text-slate-600"><strong className="text-xl text-amber-700">{numberFormat.format(monthLateCount)}</strong><br />{t("Late arrivals")}</p>
            <p className="text-sm text-slate-600"><strong className="text-xl text-violet-700">{numberFormat.format(approvedLeaveDays)}</strong><br />{t("Approved leave days")}</p>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("Tasks")}</p>
          {tasksLoading ? (
            <p className="mt-3 text-sm text-slate-500">{t("Loading tasks...")}</p>
          ) : taskError ? (
            <p role="alert" className="mt-3 text-xs text-rose-600">{t(taskError)}</p>
          ) : (
            <div className="mt-2 flex gap-5">
              <p className="text-sm text-slate-600"><strong className="text-xl text-slate-900">{numberFormat.format(activeCount)}</strong><br />{t("Active")}</p>
              <p className="text-sm text-slate-600"><strong className="text-xl text-emerald-700">{numberFormat.format(completedCount)}</strong><br />{t("Completed")}</p>
            </div>
          )}
        </section>
      </div>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t("Leave balance")}</h2>
            <p className="mt-1 text-xs text-slate-500">{t("Available balances for your leave requests.")}</p>
          </div>
          <Link
            href="/leave-request"
            className="inline-flex items-center justify-center rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700"
          >
            {t("Request leave")}
          </Link>
        </div>
        {leaveBalanceError && (
          <p role="alert" className="text-xs text-rose-600">{t(leaveBalanceError)}</p>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          {isLoadingLeaveBalance ? (
            <p className="text-sm text-slate-500">{t("Loading leave balances...")}</p>
          ) : leaveBalanceCards.length ? leaveBalanceCards.map((card) => (
            <div key={card.title} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{card.title}</p>
              <p className={`mt-2 text-2xl font-bold ${card.color}`}>
                {card.remaining === null
                  ? card.total === null
                    ? t("Unlimited")
                    : t("Unavailable")
                  : `${numberFormat.format(card.remaining)} / ${numberFormat.format(card.total ?? 0)} ${t("days")}`}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.description}</p>
            </div>
          )) : (
            <p className="text-sm text-slate-500">{t("No active leave types are available.")}</p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-slate-900">{t("Monthly activity")}</h2>
          <p className="mt-1 text-xs text-slate-500">
            {t("Attendance, late arrivals, absences, and approved leave by week.")}
          </p>
        </div>
        {hasMonthlyActivity ? (
          <>
            <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2">
              <div aria-hidden="true" className="relative h-40 text-right text-[10px] text-slate-400">
                {chartTicks.map((tick, index) => (
                  <span
                    key={`${tick}-${index}`}
                    className={`absolute right-0 ${index === 0 ? "top-0" : index === chartTicks.length - 1 ? "bottom-0" : "top-1/2 -translate-y-1/2"}`}
                  >
                    {numberFormat.format(tick)}
                  </span>
                ))}
              </div>
              <div className="relative">
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-0 h-40">
                  {chartTicks.slice(0, -1).map((tick, index) => (
                    <span
                      key={`${tick}-${index}`}
                      className="absolute inset-x-0 border-t border-dashed border-slate-200"
                      style={{ top: `${(index / (chartTicks.length - 1)) * 100}%` }}
                    />
                  ))}
                </div>
                <div
                  role="img"
                  aria-label={weeklyActivity
                    .map((week) =>
                      `${week.label}: ${numberFormat.format(week.attendance)} ${t("attendance days")}, ${numberFormat.format(week.late)} ${t("late arrivals")}, ${numberFormat.format(week.absent)} ${t("absent days")}, ${numberFormat.format(week.leave)} ${t("approved leave days")}`
                    )
                    .join(". ")}
                  className="relative z-10 grid gap-2 sm:gap-3"
                  style={{ gridTemplateColumns: `repeat(${weeklyActivity.length}, minmax(0, 1fr))` }}
                >
                  {weeklyActivity.map((week) => (
                    <div key={week.label} className="min-w-0 text-center">
                      <div className="flex h-40 items-end justify-center gap-1 border-b border-slate-300 px-1">
                        {ACTIVITY_SERIES.map(({ key, label, color }) => {
                          const value = week[key];
                          if (value === 0) return null;
                          const height = Math.max(8, (value / chartMax) * 100);
                          return (
                            <div
                              key={key}
                              title={`${t(label)}: ${value}`}
                              className="relative h-full w-4 shrink-0 sm:w-5"
                              aria-hidden="true"
                            >
                              <span
                                className="absolute inset-x-0 text-[10px] leading-none text-slate-500"
                                style={{ bottom: `calc(${height}% + 3px)` }}
                              >
                                {numberFormat.format(value)}
                              </span>
                              <span
                                className={`absolute inset-x-0 bottom-0 rounded-t-sm ${color}`}
                                style={{ height: `${height}%` }}
                              />
                            </div>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-xs font-medium text-slate-600">{week.label}</p>
                      <p className="text-[10px] text-slate-400">{numberFormat.format(week.startDay)}-{numberFormat.format(week.endDay)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
              {ACTIVITY_SERIES.map(({ key, label, color }) => (
                <span key={key} className="inline-flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-sm ${color}`} />
                  {t(label)}
                </span>
              ))}
            </div>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">
            {t("No attendance or approved leave activity for this month yet.")}
          </p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-3">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">{monthLabel}</h2>
            <div className="flex items-center gap-2">
              <button type="button" aria-label={t("Previous month")} onClick={() => changeMonth(-1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><LuChevronLeft /></button>
              <button type="button" aria-label={t("Next month")} onClick={() => changeMonth(1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><LuChevronRight /></button>
              <button type="button" onClick={goToToday} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">{t("Today")}</button>
            </div>
          </div>
          <div className="mb-2 grid grid-cols-7 text-center text-xs font-semibold text-slate-400">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{t(day)}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {calendarDays.map(({ date, key, isCurrentMonth }) => {
              const status = attendanceByDate.get(key);
              const onLeave = approvedLeaveDateKeys.has(key);
              const weeklyOff = workSchedule?.offDay === getShiftWeekday(date);
              const labels = [
                status ? t(status.replaceAll("_", " ")) : "",
                onLeave ? t("Approved leave") : "",
                weeklyOff ? t("Weekly off") : "",
              ].filter(Boolean);
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={`${date.toLocaleDateString(locale)}${labels.length ? `, ${labels.join(", ")}` : ""}`}
                  aria-pressed={key === selectedKey}
                  title={labels.join(" · ") || t("No attendance record")}
                  onClick={() => {
                    setSelectedDate(date);
                    if (date.getMonth() !== month || date.getFullYear() !== year) {
                      setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
                    }
                  }}
                  className={`relative aspect-square rounded-lg text-xs font-medium ${
                    isCurrentMonth ? "" : "opacity-50"
                  } ${status ? getStatusClass(status) : onLeave ? "bg-violet-100 text-violet-800" : weeklyOff ? "bg-slate-100 text-slate-500" : "text-slate-600 hover:bg-slate-100"} ${
                    key === selectedKey ? "ring-2 ring-slate-800 ring-offset-1" : ""
                  } ${key === todayKey ? "border border-sky-500 font-bold" : ""}`}
                >
                  {numberFormat.format(date.getDate())}
                  {onLeave && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-violet-600" />}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-slate-500">
            <span>● {t("Attendance")}</span><span className="text-amber-700">● {t("Late / undertime")}</span>
            <span className="text-rose-700">● {t("Absent")}</span><span className="text-violet-700">● {t("Approved leave")}</span>
            {workSchedule?.offDay != null && <span>● {t("Weekly off")} ({t(getWeekdayName(workSchedule.offDay))})</span>}
          </div>
          {calendarError && <p role="alert" className="mt-3 text-xs text-rose-600">{t(calendarError)}</p>}
          {leaveError && <p role="alert" className="mt-2 text-xs text-rose-600">{t(leaveError)}</p>}
          {isLoadingSchedule ? (
            <p className="mt-3 text-xs text-slate-500">{t("Loading assigned shift schedule...")}</p>
          ) : scheduleError ? (
            <p role="alert" className="mt-3 text-xs text-rose-600">{t("Unable to load shift schedule:")} {t(scheduleError)}</p>
          ) : workSchedule?.offDay == null ? (
            <p className="mt-3 text-xs text-slate-500">{t("No weekly off day configured for the assigned shift.")}</p>
          ) : null}
          <p className="mt-3 text-xs text-slate-600">
            {selectedDate.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
            {" · "}
            {[selectedStatus ? t(selectedStatus.replaceAll("_", " ")) : "", selectedIsLeave ? t("Approved leave") : "", selectedIsWeeklyOff ? t("Weekly off") : ""]
              .filter(Boolean).join(" · ") || t("No attendance record")}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-900">{t("Attendance history")}</h2>
          <p className="mt-1 text-xs text-slate-500">{t("Records for")} {monthLabel}</p>
          {attendanceSorted.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">{t("No attendance records for this month.")}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {attendanceSorted.map((record) => (
                <div key={record._id || record.date} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {parseDateOnly(record.date)?.toLocaleDateString(locale) || record.date}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatTime(record.firstCheckIn, locale)} – {formatTime(record.lastCheckOut, locale)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className={`rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${getStatusClass(record.status)}`}>
                      {t(record.status.replaceAll("_", " "))}
                    </span>
                    <p className="mt-1 text-xs text-slate-500">{formatDuration(record.effectiveWorkedMinutes, t("h"), t("m"))}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
