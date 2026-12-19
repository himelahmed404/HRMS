"use client";

import React, { useEffect, useState } from "react";
import apiClient from "@/services/api.client";
import { leaveService } from "@/services/leave.service";
import { ApiResponse } from "@/types/api.types";
import {
  getCalendarDateKey,
  getShiftWeekday,
  getWeekdayName,
  parseDateOnly,
} from "@/utils/workSchedule";
import { useLanguage } from "@/context/LanguageContext";

interface AttendanceRecord {
  date: string;
  status?: string;
}

export default function LiveAttendanceCalendar() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [approvedLeaveDates, setApprovedLeaveDates] = useState<Set<string>>(new Set());
  const [workSchedule, setWorkSchedule] = useState<{
    offDay: number | null;
    shiftTitle: string | null;
  } | null>(null);
  const [scheduleError, setScheduleError] = useState("");
  const [calendarError, setCalendarError] = useState("");
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();

  useEffect(() => {
    apiClient
      .get<ApiResponse<AttendanceRecord[]>>("/attendance/history")
      .then((res) => {
        if (res.data) setRecords(res.data);
      })
      .catch(() => setCalendarError("Unable to load attendance history."));

    leaveService
      .getMyRequests()
      .then((res) => {
        const leaveSet = new Set<string>();
        for (const l of res.data || []) {
          if (String(l.status).toUpperCase() === "APPROVED" && l.startDate && l.endDate) {
            const cur = parseDateOnly(l.startDate);
            const end = parseDateOnly(l.endDate);
            if (!cur || !end) continue;
            while (cur <= end) {
              leaveSet.add(getCalendarDateKey(cur));
              cur.setDate(cur.getDate() + 1);
            }
          }
        }
        setApprovedLeaveDates(leaveSet);
      })
      .catch(() => setCalendarError((current) => [current, "Unable to load approved leave dates."].filter(Boolean).join(" ")));

    leaveService
      .getWorkSchedule()
      .then((res) => {
        if (!res.data) throw new Error("Assigned shift schedule is unavailable.");
        setWorkSchedule(res.data);
        setScheduleError("");
      })
      .catch((error: unknown) => {
        setWorkSchedule(null);
        setScheduleError(
          error instanceof Error ? error.message : "Unable to load the assigned shift schedule.",
        );
      });
  }, []);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const recordMap = new Map<string, string>();
  for (const r of records) {
    if (r.date) {
      recordMap.set(r.date.slice(0, 10), r.status || "present");
    }
  }

  const monthLabel = now.toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 mt-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            {t("Attendance Calendar")} — {monthLabel}
          </h3>
          <p className="text-xs text-slate-500">
            {t("Past scheduled workdays without a check-in are marked in red as absent")}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 text-emerald-600">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> {t("Present")}
          </span>
          <span className="inline-flex items-center gap-1 text-sky-600">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> {t("On Leave")}
          </span>
          <span className="inline-flex items-center gap-1 text-red-600">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> {t("Absent")}
          </span>
          {workSchedule && workSchedule.offDay !== null && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              {t("Weekly off")} ({t(getWeekdayName(workSchedule.offDay))})
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-1 font-semibold text-slate-500">
            {t(d)}
          </div>
        ))}

        {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
          <div key={`empty-${idx}`} />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(
            day
          ).padStart(2, "0")}`;
          const date = new Date(year, month, day);
          const isWeeklyOffDay = Boolean(
            workSchedule &&
              workSchedule.offDay !== null &&
              workSchedule.offDay === getShiftWeekday(date),
          );
          const status = recordMap.get(dateStr);
          const isOnLeave = approvedLeaveDates.has(dateStr);
          const isPast = day < todayDate;
          const isAbsent =
            !isOnLeave &&
            !isWeeklyOffDay &&
            (status === "absent" || (isPast && !status && workSchedule !== null));
          const isPresent = Boolean(status && status !== "absent");
          const isToday = day === todayDate;

          let cellClass = "border-slate-200 text-slate-700";
          if (isOnLeave) {
            cellClass = "bg-sky-500/20 border-sky-500 text-sky-500 font-semibold";
          } else if (isAbsent) {
            cellClass = "bg-red-500/20 border-red-500 text-red-500 font-semibold";
          } else if (isPresent) {
            cellClass =
              "bg-emerald-500/20 border-emerald-500 text-emerald-500 font-semibold";
          } else if (isWeeklyOffDay) {
            cellClass = "bg-slate-100 border-slate-300 text-slate-500 font-semibold";
          } else if (isToday) {
            cellClass = "border-sky-500 text-sky-500 font-bold";
          }

          return (
            <div
              key={dateStr}
              className={`py-2 rounded-lg border text-xs ${cellClass}`}
            >
              {day.toLocaleString(locale)}
            </div>
          );
        })}
      </div>
      {calendarError && (
        <p role="alert" className="mt-3 text-xs text-rose-600">{t(calendarError)}</p>
      )}
      {scheduleError && (
        <p role="alert" className="mt-3 text-xs text-rose-600">
          {t("Unable to load shift schedule")}: {t(scheduleError)}. {t("Automatic absence marking is paused.")}
        </p>
      )}
    </div>
  );
}
