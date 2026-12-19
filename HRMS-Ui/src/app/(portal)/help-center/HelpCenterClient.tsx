"use client";

import React, { useCallback, useState } from "react";
import { Helmet } from "react-helmet-async";
import helpCenterService, { SupportTicket } from "@/services/helpCenter.service";
import { useLanguage } from "@/context/LanguageContext";
import { INFINITE_PAGE_SIZE, useInfiniteData } from "@/hooks/useInfiniteData";

const FAQS = [
  {
    q: "How do I request time off or leave?",
    a: "Navigate to Leave Request or Time Off in the sidebar, select your leave type and dates, and submit for approval.",
  },
  {
    q: "Where can I download my monthly payslip?",
    a: "Open the Payslip page from the sidebar to view and download your generated payslips.",
  },
  {
    q: "How do I update my personal preferences?",
    a: "Go to Settings in the sidebar to configure your language, date format, and notification preferences.",
  },
];

export default function HelpCenterPage() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [submitting, setSubmitting] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<SupportTicket["category"]>("General");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchTicketPage = useCallback(async (page: number, limit: number) => {
    const response = await helpCenterService.getMyTickets(page, limit);
    return response.data ?? [];
  }, []);
  const {
    data: tickets,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    reload,
    loadMore,
  } = useInfiniteData<SupportTicket>(fetchTicketPage);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      await helpCenterService.createTicket({ subject, category, description });
      setSubject("");
      setDescription("");
      setMessage({ type: "success", text: "Support ticket submitted." });
      await reload();
    } catch {
      setMessage({ type: "error", text: "Failed to submit support ticket." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{t("Help Center")} | EuITSols HRMS</title>
      </Helmet>

      <div className="space-y-6 max-w-4xl">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t("Help Center")}</h2>
          <p className="text-xs text-slate-500">
            {t("Browse frequently asked questions or submit an internal support ticket")}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            {t("Frequently Asked Questions")}
          </h3>
          <div className="space-y-3">
            {FAQS.map((item) => (
              <div key={item.q} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                <p className="text-sm font-medium text-slate-900">{t(item.q)}</p>
                  <p className="text-xs text-slate-600 mt-1">{t(item.a)}</p>
              </div>
            ))}
          </div>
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

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">{t("Submit a Support Ticket")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t("Subject")}
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t("Category")}
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as SupportTicket["category"])
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                <option value="General">{t("General")}</option>
                <option value="HR">{t("HR")}</option>
                <option value="IT">{t("IT")}</option>
                <option value="Payroll">{t("Payroll")}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t("Description")}
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? t("Submitting...") : t("Submit Ticket")}
            </button>
          </div>
        </form>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">{t("My Support Tickets")}</h3>
          </div>
          {loading ? (
            <div className="p-6 text-sm text-slate-500">{t("Loading tickets...")}</div>
          ) : tickets.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">{t("No support tickets yet.")}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tickets.map((ticket) => (
                <div key={ticket._id} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{ticket.subject}</p>
                    <p className="text-xs text-slate-500">
                      {t(ticket.category)} • {new Date(ticket.createdAt).toLocaleDateString(locale)}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 capitalize">
                    {t(ticket.status.replace("_", " "))}
                  </span>
                </div>
              ))}
            </div>
          )}
          {loadError && (
            <p role="alert" className="p-4 text-sm text-red-600">
              {loadError}
            </p>
          )}
          {hasMore && (
            <div className="border-t border-slate-100 p-4 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMore()}
                className="text-sm font-medium text-sky-700 disabled:opacity-50"
              >
                {loadingMore
                  ? t("Loading...")
                  : t(`Load ${INFINITE_PAGE_SIZE} more`)}
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
