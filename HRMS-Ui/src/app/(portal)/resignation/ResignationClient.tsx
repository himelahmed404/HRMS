"use client";

import React, { useCallback, useState } from "react";
import { Helmet } from "react-helmet-async";
import resignationService, { ResignationRecord } from "@/services/resignation.service";
import { useLanguage } from "@/context/LanguageContext";
import { INFINITE_PAGE_SIZE, useInfiniteData } from "@/hooks/useInfiniteData";

export default function ResignationPage() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [submitting, setSubmitting] = useState(false);
  const [reason, setReason] = useState("");
  const [lastWorkingDate, setLastWorkingDate] = useState("");
  const [noticePeriodDays, setNoticePeriodDays] = useState(30);
  const [comments, setComments] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchRecordPage = useCallback(async (page: number, limit: number) => {
    const response = await resignationService.getMy(page, limit);
    return response.data ?? [];
  }, []);
  const {
    data: records,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    reload,
    loadMore,
  } = useInfiniteData<ResignationRecord>(fetchRecordPage);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      await resignationService.submit({
        reason,
        lastWorkingDate,
        noticePeriodDays,
        comments,
      });
      setReason("");
      setLastWorkingDate("");
      setComments("");
      setMessage({ type: "success", text: "Resignation submitted successfully." });
      await reload();
    } catch {
      setMessage({ type: "error", text: "Failed to submit resignation." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (id: string) => {
    try {
      await resignationService.withdraw(id);
      setMessage({ type: "success", text: "Resignation withdrawn." });
      await reload();
    } catch {
      setMessage({ type: "error", text: "Failed to withdraw resignation." });
    }
  };

  return (
    <>
      <Helmet>
        <title>{t("Resignation")} | EuITSols HRMS</title>
      </Helmet>

      <div className="space-y-6 max-w-4xl">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t("Resignation")}</h2>
          <p className="text-xs text-slate-500">
            {t("Submit a resignation request and track its approval status")}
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

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">{t("Submit Resignation")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t("Last Working Date")}
              </label>
              <input
                type="date"
                required
                value={lastWorkingDate}
                onChange={(e) => setLastWorkingDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t("Notice Period (Days)")}
              </label>
              <input
                type="number"
                min={0}
                value={noticePeriodDays}
                onChange={(e) => setNoticePeriodDays(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t("Reason")}
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("e.g., Career growth, relocation")}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t("Additional Comments")}
            </label>
            <textarea
              rows={3}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? t("Submitting...") : t("Submit Resignation")}
            </button>
          </div>
        </form>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">{t("My Resignation Requests")}</h3>
          </div>
          {loading ? (
            <div className="p-6 text-sm text-slate-500">{t("Loading...")}</div>
          ) : records.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">{t("No resignation requests found.")}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {records.map((rec) => (
                <div
                  key={rec._id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-900">{rec.reason}</p>
                    <p className="text-xs text-slate-500">
                      {t("Last working date")}:{" "}
                      {new Date(rec.lastWorkingDate).toLocaleDateString(locale)} • {t("Notice")}:{" "}
                      {rec.noticePeriodDays.toLocaleString(locale)} {t("days")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 capitalize">
                      {t(rec.status)}
                    </span>
                    {rec.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(rec._id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
                      >
                        {t("Withdraw")}
                      </button>
                    )}
                  </div>
                </div>
              ))}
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
      </div>
    </>
  );
}
