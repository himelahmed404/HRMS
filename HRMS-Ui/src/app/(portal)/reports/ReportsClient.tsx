"use client";

import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import reportsService, { ReportsSummary } from "@/services/reports.service";
import { useLanguage } from "@/context/LanguageContext";

export default function ReportsPage() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    reportsService
      .getSummary()
      .then((res) => {
        if (res.data) setSummary(res.data);
      })
      .catch(() => {
        setError("Failed to load reports. Admin access is required.");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleExportCsv = () => {
    if (!summary) return;
    const rows = [
      [t("Metric"), t("Value")],
      [t("Total Employees"), String(summary.headcount.totalEmployees)],
      [t("Active Employees"), String(summary.headcount.activeEmployees)],
      [t("Total Departments"), String(summary.headcount.totalDepartments)],
      [t("Pending Leave Requests"), String(summary.leave.pendingRequests)],
      [t("Approved Leave Requests"), String(summary.leave.approvedRequests)],
      [t("Total Resignations"), String(summary.turnover.totalResignations)],
      [t("Approved Resignations"), String(summary.turnover.approvedResignations)],
      [t("Turnover Rate (%)"), String(summary.turnover.turnoverRatePercent)],
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hrms-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <Helmet>
        <title>{t("Reports")} | EuITSols HRMS</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t("Reports")}</h2>
            <p className="text-xs text-slate-500">
              {t("Headcount analytics, leave summaries, and turnover metrics")}
            </p>
          </div>

          {summary && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              {t("Export CSV")}
            </button>
          )}
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl text-sm border bg-red-50 border-red-200 text-red-700">
            {t(error)}
          </div>
        )}

        {loading ? (
          <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {t("Generating reports...")}
          </div>
        ) : summary ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <p className="text-xs font-medium text-slate-500 uppercase">{t("Headcount")}</p>
              <p className="text-2xl font-bold text-slate-900">
                {summary.headcount.totalEmployees.toLocaleString(locale)}
              </p>
              <p className="text-xs text-slate-600">
                {t("Active")}: {summary.headcount.activeEmployees.toLocaleString(locale)} • {t("Departments")}:{" "}
                {summary.headcount.totalDepartments.toLocaleString(locale)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <p className="text-xs font-medium text-slate-500 uppercase">{t("Leave Activity")}</p>
              <p className="text-2xl font-bold text-slate-900">
                {summary.leave.approvedRequests.toLocaleString(locale)}
              </p>
              <p className="text-xs text-slate-600">
                {t("Approved")} • {t("Pending")}: {summary.leave.pendingRequests.toLocaleString(locale)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <p className="text-xs font-medium text-slate-500 uppercase">{t("Turnover Rate")}</p>
              <p className="text-2xl font-bold text-slate-900">
                {summary.turnover.turnoverRatePercent.toLocaleString(locale)}%
              </p>
              <p className="text-xs text-slate-600">
                {t("Approved Resignations")}: {summary.turnover.approvedResignations.toLocaleString(locale)} /{" "}
                {summary.turnover.totalResignations.toLocaleString(locale)}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
