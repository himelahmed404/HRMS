"use client";

import React, { useEffect, useState } from "react";
import apiClient from "@/services/api.client";
import { useLanguage } from "@/context/LanguageContext";
import Modal from "@/components/ui/Modal";

interface LiveAttendanceClockProps {
  attendanceDate?: string;
  isLate?: boolean;
  lateByMinutes?: number | null;
}

function getLocalDateKey(date: Date) {
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const dateValues = Object.fromEntries(dateParts.map((part) => [part.type, part.value]));
  return `${dateValues.year}-${dateValues.month}-${dateValues.day}`;
}

export default function LiveAttendanceClock({
  attendanceDate,
  isLate = false,
  lateByMinutes,
}: LiveAttendanceClockProps) {
  const { t, language } = useLanguage();
  const numberLocale = language === "bn" ? "bn-BD" : undefined;
  const [now, setNow] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [isCorrectionOpen, setIsCorrectionOpen] = useState(false);
  const [corrDate, setCorrDate] = useState(() => getLocalDateKey(new Date()));
  const [corrCheckIn, setCorrCheckIn] = useState("09:00");
  const [corrCheckOut, setCorrCheckOut] = useState("17:00");
  const [corrReason, setCorrReason] = useState("");

  useEffect(() => {
    const initialTimer = setTimeout(() => setNow(new Date()), 0);
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(timer);
    };
  }, []);

  const handlePunch = async (punchType: "CHECK_IN" | "CHECK_OUT") => {
    setBusy(true);
    setStatusMsg(null);
    setStatusError(false);
    try {
      await apiClient.post("/attendance/live-punch", { punchType });
      window.dispatchEvent(new Event("attendance-updated"));
      setStatusMsg(
        punchType === "CHECK_IN"
          ? t("Checked in successfully.")
          : t("Checked out successfully.")
      );
    } catch {
      setStatusMsg(t("Failed to record punch."));
      setStatusError(true);
    } finally {
      setBusy(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    setStatusError(false);
    try {
      await apiClient.post("/attendance/correction-request", {
        date: corrDate,
        requestedCheckIn: corrCheckIn,
        requestedCheckOut: corrCheckOut,
        reason: corrReason,
      });
      setIsCorrectionOpen(false);
      setCorrReason("");
      setStatusMsg(t("Time correction request submitted."));
    } catch {
      setStatusMsg(t("Failed to submit time correction request."));
      setStatusError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        <p className="text-xs font-medium text-slate-500 uppercase">{t("Live Date & Time")}</p>
        <p className="text-2xl font-bold font-mono text-slate-900">
          {now ? now.toLocaleTimeString() : "--:--:--"}
        </p>
        <p className="text-xs text-slate-500">
          {now
            ? now.toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })
            : ""}
        </p>
        {isLate && lateByMinutes !== undefined && lateByMinutes !== null && (
          <p className="mt-2 text-sm font-semibold text-amber-700" role="status">
            {t("Late by")} {new Intl.NumberFormat(numberLocale).format(lateByMinutes)} {t("minutes")}
          </p>
        )}
        {statusMsg && (
          <p
            role={statusError ? "alert" : "status"}
            aria-live="polite"
            className={`mt-1 text-xs ${statusError ? "text-rose-600" : "text-emerald-600"}`}
          >
            {statusMsg}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isLate && (
          <button
            type="button"
            onClick={() => {
              setCorrDate(attendanceDate || getLocalDateKey(new Date()));
              setIsCorrectionOpen(true);
            }}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
          >
            {t("Request Time Correction")}
          </button>
        )}
      </div>

      <Modal
        isOpen={isCorrectionOpen}
        onClose={() => setIsCorrectionOpen(false)}
        title={t("Time Correction Request")}
        maxWidth="md"
      >
            <form onSubmit={handleCorrectionSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t("Date")}
                </label>
                <input
                  type="date"
                  required
                  value={corrDate}
                  onChange={(e) => setCorrDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t("Check In")}
                  </label>
                  <input
                    type="time"
                    value={corrCheckIn}
                    onChange={(e) => setCorrCheckIn(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t("Check Out")}
                  </label>
                  <input
                    type="time"
                    value={corrCheckOut}
                    onChange={(e) => setCorrCheckOut(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t("Reason")}
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={1000}
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCorrectionOpen(false)}
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {busy ? t("Submitting...") : t("Submit Request")}
                </button>
              </div>
            </form>
      </Modal>
    </div>
  );
}
