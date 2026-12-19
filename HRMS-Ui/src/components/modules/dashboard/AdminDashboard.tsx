"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { employeeService } from "@/services/employee.service";
import { roleService } from "@/services/role.service";
import { departmentService } from "@/services/department.service";
import { shiftService } from "@/services/shift.service";
import { auditLogService } from "@/services/auditLog.service";
import { assetService } from "@/services/asset.service";
import { AuditLogRecord } from "@/types/auditLog.types";
import { useLanguage } from "@/context/LanguageContext";
import {
  LuUsers,
  LuShieldCheck,
  LuBuilding2,
  LuSlidersHorizontal,
  LuHistory,
  LuArrowRight,
  LuCircleCheck,
  LuTrash2,
  LuClock,
  LuCalendar,
  LuLaptop,
  LuUserPlus,
  LuRotateCcw,
} from "react-icons/lu";

export default function AdminDashboard() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const numberFormat = new Intl.NumberFormat(locale);

  const [totalEmployees, setTotalEmployees] = useState(0);
  const [totalRoles, setTotalRoles] = useState(0);
  const [totalDepartments, setTotalDepartments] = useState(0);
  const [totalShifts, setTotalShifts] = useState(0);
  const [deletedCount, setDeletedCount] = useState(0);
  const [recentLogs, setRecentLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    const fetchDashboardData = async () => {
      const results = await Promise.allSettled([
        employeeService.getAll({ limit: 1 }),
        roleService.getAll(),
        departmentService.getAll(),
        shiftService.getAll(),
        auditLogService.getAll({ limit: 5 }),
        roleService.getRecycleBin(),
        departmentService.getRecycleBin(),
        shiftService.getRecycleBin(),
        assetService.getRecycleBin(),
      ]);
      if (!active) return;

      const errors: string[] = [];
      const [employees, roles, departments, shifts, logs, roleBin, departmentBin, shiftBin, assetBin] = results;
      if (employees.status === "fulfilled") setTotalEmployees(employees.value.pagination?.total ?? employees.value.data?.length ?? 0);
      else errors.push(employees.reason instanceof Error ? employees.reason.message : "Unable to load employee count.");
      if (roles.status === "fulfilled") setTotalRoles(roles.value.data?.length ?? 0);
      else errors.push(roles.reason instanceof Error ? roles.reason.message : "Unable to load roles.");
      if (departments.status === "fulfilled") setTotalDepartments(departments.value.data?.length ?? 0);
      else errors.push(departments.reason instanceof Error ? departments.reason.message : "Unable to load departments.");
      if (shifts.status === "fulfilled") setTotalShifts(shifts.value.data?.length ?? 0);
      else errors.push(shifts.reason instanceof Error ? shifts.reason.message : "Unable to load shifts.");
      if (logs.status === "fulfilled") setRecentLogs(logs.value.data?.slice(0, 5) ?? []);
      else errors.push(logs.reason instanceof Error ? logs.reason.message : "Unable to load audit activity.");
      const recycleBinResults = [roleBin, departmentBin, shiftBin, assetBin];
      if (recycleBinResults.every((result) => result.status === "fulfilled")) {
        setDeletedCount(recycleBinResults.reduce(
          (sum, result) => sum + (result.status === "fulfilled" ? result.value.data?.length ?? 0 : 0),
          0
        ));
      } else {
        errors.push("Unable to load one or more recycle-bin categories.");
      }
      setLoadError(errors.join(" "));
      setLoading(false);
    };

    void fetchDashboardData();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t("Admin Console")}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t("System configuration, user management, and security governance for")} {user?.name || t("Administrator")}.
          </p>
        </div>

        {loadError && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {t(loadError)}
          </p>
        )}

        <div className="flex items-center gap-2 self-start sm:self-auto bg-slate-50 text-slate-600 border border-slate-200/80 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-2xs">
          <span>{t("Administrative workspace")}</span>
        </div>
      </div>

      {/* Admin Metrics Cards (4 Columns) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/employees"
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-[#0084f4] transition group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t("Total Users")}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? "..." : `${numberFormat.format(totalEmployees)} ${t("Registered")}`}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0084f4] flex items-center justify-center text-lg">
              <LuUsers />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("Manage accounts")}</span>
            <LuArrowRight className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/roles"
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-[#0084f4] transition group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t("System Roles")}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? "..." : `${numberFormat.format(totalRoles)} ${t("Defined")}`}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-lg">
              <LuShieldCheck />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("RBAC permissions")}</span>
            <LuArrowRight className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/departments"
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-[#0084f4] transition group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t("Organization")}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? "..." : `${numberFormat.format(totalDepartments)} ${t("Departments")}`}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg">
              <LuBuilding2 />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("Structure & divisions")}</span>
            <LuArrowRight className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/admin/recycle-bin"
          className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:border-[#0084f4] transition group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t("Recycle Bin")}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? "..." : `${numberFormat.format(deletedCount)} ${t("Deleted")}`}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center text-lg">
              <LuTrash2 />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("Recovery center")}</span>
            <LuArrowRight className="group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>

      {/* Admin Quick Action Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">{t("Administration Controls")}</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/employees"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuUserPlus className="text-[#0084f4] text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("User Management")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Quick add & role assignments")}</p>
            </Link>

            <Link
              href="/roles"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuShieldCheck className="text-indigo-600 text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("Roles & Permissions")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("RBAC permissions matrix")}</p>
            </Link>

            <Link
              href="/departments"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuBuilding2 className="text-emerald-600 text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("Departments")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Structure & employee transfers")}</p>
            </Link>

            <Link
              href="/shifts"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuClock className="text-sky-600 text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("Work Schedules")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Shifts & working hours")}</p>
            </Link>

            <Link
              href="/admin/recycle-bin"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuRotateCcw className="text-rose-600 text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("Recycle Bin")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Restore deleted records")}</p>
            </Link>

            <Link
              href="/system-settings"
              className="p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/70 border border-slate-200/70 transition"
            >
              <LuSlidersHorizontal className="text-amber-600 text-lg mb-2" />
              <p className="text-sm font-bold text-slate-900">{t("System Settings")}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t("Platform policies & security")}</p>
            </Link>
          </div>
        </div>

        {/* Security & Health Card / Recent Audit Feed */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <LuHistory className="text-[#0084f4]" />
                <span>{t("Recent Audit Activity")}</span>
              </h2>
              <Link
                href="/audit-log"
                className="text-xs font-semibold text-[#0084f4] hover:underline"
              >
                {t("View all logs")}
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">{t("Loading audit feed...")}</div>
            ) : recentLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                {t("No recent administrative events recorded.")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentLogs.map((log) => (
                  <div
                    key={log._id}
                    className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{log.action}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {t("By")} {log.actorEmail} · {new Date(log.createdAt).toLocaleTimeString(locale)}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {log.targetResource}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t("Auth: Better-Auth MongoAdapter")}</span>
            <span className="text-slate-500 font-semibold">
              {t("Signed in as")} {user?.name || user?.email || t("Authenticated user")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
