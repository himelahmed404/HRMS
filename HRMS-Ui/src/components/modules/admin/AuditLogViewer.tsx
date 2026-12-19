"use client";

import { useCallback, useState } from "react";
import { auditLogService } from "@/services/auditLog.service";
import { AuditLogRecord } from "@/types/auditLog.types";
import Modal from "@/components/ui/Modal";
import {
  LuHistory,
  LuSearch,
  LuFilter,
  LuRefreshCw,
  LuCalendar,
  LuUser,
  LuShieldCheck,
  LuEye,
  LuFileText,
} from "react-icons/lu";
import { useLanguage } from "@/context/LanguageContext";
import { useInfiniteData } from "@/hooks/useInfiniteData";
import InfiniteScrollTrigger from "@/components/ui/InfiniteScrollTrigger";

export default function AuditLogViewer() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  // Filters
  const [searchEmail, setSearchEmail] = useState("");
  const [appliedSearchEmail, setAppliedSearchEmail] = useState("");
  const [selectedAction, setSelectedAction] = useState("all");
  const [selectedResource, setSelectedResource] = useState("all");

  // Selected for Details Modal
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);

  const fetchAuditPage = useCallback(async (page: number, limit: number) => {
    const response = await auditLogService.getAll({
      page,
      limit,
      actorEmail: appliedSearchEmail || undefined,
      action: selectedAction !== "all" ? selectedAction : undefined,
      targetResource: selectedResource !== "all" ? selectedResource : undefined,
    });
    return response.data || [];
  }, [appliedSearchEmail, selectedAction, selectedResource]);
  const {
    data: logs,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    reload: loadAuditLogs,
    loadMore,
  } = useInfiniteData(fetchAuditPage);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearchEmail(searchEmail);
  };

  const getActionBadge = (action: string) => {
    let classes = "bg-slate-100 text-slate-700 border-slate-200";
    if (action.includes("CREATE")) {
      classes = "bg-emerald-50 text-emerald-700 border-emerald-200";
    } else if (action.includes("UPDATE") || action.includes("TRANSFER")) {
      classes = "bg-sky-50 text-sky-700 border-sky-200";
    } else if (action.includes("DEACTIVATE") || action.includes("DELETE")) {
      classes = "bg-rose-50 text-rose-700 border-rose-200";
    } else if (action.includes("RESTORE")) {
      classes = "bg-indigo-50 text-indigo-700 border-indigo-200";
    }

    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${classes}`}>
        {t(action)}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            {t("Security & Audit Logs")}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {t("Immutable chronicle of administrative modifications, security events, and user lifecycle operations.")}
          </p>
        </div>

        {loadError && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {t(loadError)}
          </p>
        )}

        <button
          onClick={loadAuditLogs}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-2xs self-start sm:self-auto"
        >
          <LuRefreshCw className={`text-xs ${loading ? "animate-spin" : ""}`} />
          <span>{t("Refresh Logs")}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
          <input
            type="text"
            value={searchEmail}
            onChange={(e) => setSearchEmail(e.target.value)}
            placeholder={t("Search by administrator email...")}
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4] focus:ring-1 focus:ring-[#0084f4]"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Action Filter */}
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#0084f4]"
          >
            <option value="all">{t("All Actions")}</option>
            <option value="EMPLOYEE_CREATED">EMPLOYEE_CREATED</option>
            <option value="EMPLOYEE_UPDATED">EMPLOYEE_UPDATED</option>
            <option value="EMPLOYEE_DEACTIVATED">EMPLOYEE_DEACTIVATED</option>
            <option value="EMPLOYEE_TRANSFERRED">EMPLOYEE_TRANSFERRED</option>
            <option value="ROLE_CREATED">ROLE_CREATED</option>
            <option value="DEPARTMENT_CREATED">DEPARTMENT_CREATED</option>
          </select>

          {/* Resource Filter */}
          <select
            value={selectedResource}
            onChange={(e) => setSelectedResource(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#0084f4]"
          >
            <option value="all">{t("All Target Resources")}</option>
            <option value="Employee">{t("Employee")}</option>
            <option value="Role">{t("Role")}</option>
            <option value="Department">{t("Department")}</option>
            <option value="Shift">{t("Shift")}</option>
            <option value="Asset">{t("Asset")}</option>
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-2">
            <span className="loading loading-spinner text-[#0084f4]"></span>
            <span className="text-xs font-medium">{t("Loading audit logs...")}</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-300 flex items-center justify-center text-2xl mb-3 border border-slate-100">
              <LuHistory />
            </div>
            <p className="text-sm font-semibold text-slate-700">{t("No audit logs recorded yet.")}</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              {t("All employee creations, transfers, deactivations, and role modifications will appear here.")}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-5">{t("Timestamp")}</th>
                  <th className="py-3.5 px-5">{t("Administrator")}</th>
                  <th className="py-3.5 px-5">{t("Action")}</th>
                  <th className="py-3.5 px-5">{t("Resource")}</th>
                  <th className="py-3.5 px-5 text-right">{t("Details")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString(locale)}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-slate-100 text-[#0084f4] flex items-center justify-center text-[10px] font-bold">
                          {log.actorEmail ? log.actorEmail.charAt(0).toUpperCase() : <LuUser />}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800">{log.actorEmail}</p>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {t("Role")}: {log.actorRole || t("Admin")}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      {getActionBadge(log.action)}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-medium text-slate-700 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-xs">
                        {log.targetResource}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#0084f4] hover:bg-sky-50 rounded-lg transition"
                      >
                        <LuEye className="text-xs" />
                        <span>{t("Inspect")}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <InfiniteScrollTrigger
        hasMore={hasMore && !loading}
        loading={loadingMore}
        error={loadError}
        onLoadMore={loadMore}
        onRetry={loadMore}
      />

      {/* Inspect Details Modal */}
      <Modal
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title={t("Audit Event Details")}
        maxWidth="lg"
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div>
                <p className="text-slate-400 font-semibold uppercase text-[10px]">{t("Action")}</p>
                <p className="font-bold text-slate-800 mt-0.5">{t(selectedLog.action)}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold uppercase text-[10px]">{t("Resource")}</p>
                <p className="font-bold text-slate-800 mt-0.5">{selectedLog.targetResource}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold uppercase text-[10px]">{t("Actor")}</p>
                <p className="font-medium text-slate-800 mt-0.5">{selectedLog.actorEmail}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold uppercase text-[10px]">{t("Timestamp")}</p>
                <p className="font-medium text-slate-800 mt-0.5">
                  {new Date(selectedLog.createdAt).toLocaleString(locale)}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <LuFileText className="text-slate-400" />
                <span>{t("Payload Details & Metadata:")}</span>
              </p>
              <pre className="bg-slate-900 text-slate-100 p-4 rounded-xl text-xs font-mono overflow-x-auto max-h-60 leading-relaxed">
                {JSON.stringify(selectedLog.details || {}, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                {t("Close")}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

