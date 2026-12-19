"use client";

import React, { useCallback, useState } from "react";
import { Helmet } from "react-helmet-async";
import offboardingService, {
  OffboardingChecklist,
  OffboardingRecord,
} from "@/services/offboarding.service";
import { useLanguage } from "@/context/LanguageContext";
import { INFINITE_PAGE_SIZE, useInfiniteData } from "@/hooks/useInfiniteData";

const CHECKLIST_LABELS: { key: keyof OffboardingChecklist; label: string }[] = [
  { key: "assetsReturned", label: "Assets Returned" },
  { key: "finalPayrollSettled", label: "Final Payroll Settled" },
  { key: "exitInterviewCompleted", label: "Exit Interview Completed" },
  { key: "accountDeactivated", label: "Account Deactivated" },
];

export default function OffboardingPage() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchRecordPage = useCallback(async (page: number, limit: number) => {
    const response = await offboardingService.getAll(page, limit);
    return response.data ?? [];
  }, []);
  const {
    data: records,
    setData: setRecords,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    loadMore,
  } = useInfiniteData<OffboardingRecord>(fetchRecordPage);

  const toggleChecklistItem = async (
    record: OffboardingRecord,
    key: keyof OffboardingChecklist
  ) => {
    const nextValue = !record.checklist[key];
    try {
      const res = await offboardingService.updateChecklist(record._id, {
        [key]: nextValue,
      });
      if (res.data) {
        setRecords((prev) =>
          prev.map((r) => (r._id === record._id ? { ...r, ...res.data } : r))
        );
      }
    } catch {
      setMessage({ type: "error", text: "Failed to update checklist." });
    }
  };

  return (
    <>
      <Helmet>
        <title>{t("Offboarding")} | EuITSols HRMS</title>
      </Helmet>

      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t("Offboarding")}</h2>
          <p className="text-xs text-slate-500">
            {t("Track exit checklists, asset returns, final payroll, and account deactivation")}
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
            {t(message.text)}
          </div>
        )}
        {loadError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {t(loadError)}
          </div>
        )}

        {loading ? (
          <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {t("Loading offboarding workflows...")}
          </div>
        ) : records.length === 0 ? (
          <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {t("No active offboarding workflows.")}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {records.map((rec) => {
              const userObj =
                typeof rec.userId === "object" && rec.userId !== null
                  ? rec.userId
                  : { name: t("Employee"), email: "" };
              return (
                <div
                  key={rec._id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {userObj.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {t("Last working date")}:{" "}
                        {new Date(rec.lastWorkingDate).toLocaleDateString(locale)}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                        rec.status === "completed"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {t(rec.status === "completed" ? "Completed" : "In Progress")}
                    </span>
                  </div>

                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    {CHECKLIST_LABELS.map(({ key, label }) => (
                      <label
                        key={key}
                        className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={rec.checklist[key]}
                          onChange={() => toggleChecklistItem(rec, key)}
                          className="rounded border-slate-300"
                        />
                        {t(label)}
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {hasMore && !loading && (
          <div className="text-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void loadMore()}
              className="text-sm font-medium text-sky-700 disabled:opacity-50"
            >
              {loadingMore ? t("Loading...") : t(`Load ${INFINITE_PAGE_SIZE} more`)}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
