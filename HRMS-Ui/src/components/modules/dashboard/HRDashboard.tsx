"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { reportsService } from "@/services/reports.service";
import reviewQueueService from "@/services/reviewQueue.service";
import { attendanceService } from "@/services/attendance.service";
import type { AttendanceDevice } from "@/types/attendance.types";
import { useLanguage } from "@/context/LanguageContext";
import {
  LuUsers,
  LuCalendarCheck,
  LuCalendarX,
  LuBadgeDollarSign,
  LuPlaneTakeoff,
  LuSlidersHorizontal,
  LuFileText,
  LuArrowRight,
} from "react-icons/lu";

export default function HRDashboard() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const numberFormat = new Intl.NumberFormat(locale);
  const [totalEmployees, setTotalEmployees] = useState<number>(0);
  const [presentToday, setPresentToday] = useState<number>(0);
  const [pendingReviews, setPendingReviews] = useState<number>(0);
  const [devices, setDevices] = useState<AttendanceDevice[]>([]);
  const [dashboardError, setDashboardError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      const [reports, reviews, deviceList, roster] = await Promise.allSettled([
        reportsService.getSummary(),
        reviewQueueService.getAll(),
        attendanceService.getDevices(),
        attendanceService.getRoster(),
      ]);
      if (!active) return;

      const errors: string[] = [];
      if (reports.status === "fulfilled" && reports.value.data) {
        setTotalEmployees(reports.value.data.headcount.totalEmployees);
      } else if (reports.status === "rejected") {
        errors.push(reports.reason instanceof Error ? reports.reason.message : "Unable to load workforce summary.");
      }

      if (reviews.status === "fulfilled") {
        setPendingReviews(Array.isArray(reviews.value.data) ? reviews.value.data.length : 0);
      } else {
        errors.push(reviews.reason instanceof Error ? reviews.reason.message : "Unable to load pending reviews.");
      }

      if (deviceList.status === "fulfilled") {
        setDevices(Array.isArray(deviceList.value.data) ? deviceList.value.data : []);
      } else {
        errors.push(deviceList.reason instanceof Error ? deviceList.reason.message : "Unable to load attendance devices.");
      }

      if (roster.status === "fulfilled") {
        setPresentToday(
          (roster.value.data || []).filter((item) => Boolean(item.checkIn) && item.status !== "on_leave").length
        );
      } else {
        errors.push(roster.reason instanceof Error ? roster.reason.message : "Unable to load attendance roster.");
      }
      setDashboardError(errors.join(" "));
      setIsLoading(false);
    };
    void loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const currentMonthLabel = new Date().toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* HR Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t("HR Workspace")}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t("Human resources operations, employee directory, and company workforce management.")}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto bg-sky-50 text-sky-700 border border-sky-200/80 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-2xs">
          <span>{t("Logged in as:")} {user?.name || user?.email || t("Authenticated user")}</span>
        </div>
      </div>

      {dashboardError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {t(dashboardError)}
        </p>
      )}

      {/* HR Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/employees"
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-[#0084f4] transition group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t("Staff Members")}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{isLoading ? "…" : `${numberFormat.format(totalEmployees)} ${t("Employees")}`}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg">
              <LuUsers />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("Employee directory")}</span>
            <LuArrowRight className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/attendance"
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-[#0084f4] transition group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t("Attendance Today")}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{isLoading ? "…" : `${numberFormat.format(presentToday)} ${t("Present")}`}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0084f4] flex items-center justify-center text-lg">
              <LuCalendarCheck />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("Terminal punch oversight")}</span>
            <LuArrowRight className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/review-queue"
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-[#0084f4] transition group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t("Time Off Requests")}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{isLoading ? "…" : `${numberFormat.format(pendingReviews)} ${t("Pending")}`}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg">
              <LuCalendarX />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("Leave approval queue")}</span>
            <LuArrowRight className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/payroll"
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-[#0084f4] transition group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t("Current month")}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{currentMonthLabel}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center text-lg">
              <LuBadgeDollarSign />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("Review salary runs")}</span>
            <LuArrowRight className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>

      {/* HR Operations Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">{t("Workforce Operations")}</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/review-queue"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuSlidersHorizontal className="text-[#0084f4] text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("Review Queue")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Pending approvals & requests")}</p>
            </Link>

            <Link
              href="/offboarding"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuPlaneTakeoff className="text-indigo-600 text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("Offboarding")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Handover & exit clearances")}</p>
            </Link>

            <Link
              href="/reports"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuFileText className="text-emerald-600 text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("HR Reports")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Turnover, headcount & stats")}</p>
            </Link>

            <Link
              href="/employees"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuUsers className="text-amber-600 text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("Staff Records")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Documents & contracts")}</p>
            </Link>
          </div>
        </div>

        {/* Attendance Devices */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">{t("Attendance Devices")}</h2>
          <div className="space-y-3">
            {devices.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">
                {isLoading ? t("Loading registered devices...") : t("No attendance devices registered.")}
              </p>
            ) : devices.map((device) => (
              <div key={device.deviceId} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div>
                  <p className="text-xs font-bold text-slate-900">{device.name}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{device.deviceId} · {device.location} · {device.protocol}</p>
                </div>
                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold capitalize text-slate-700">
                  {t(device.status)}
                </span>
              </div>
            ))}

            <div className="pt-2 text-xs text-slate-500 flex items-center justify-between">
              <span>{t("Sync Protocol: REST_WEBHOOK")}</span>
              <Link href="/attendance" className="text-[#0084f4] font-semibold hover:underline">
                {t("View Company Attendance")} →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
