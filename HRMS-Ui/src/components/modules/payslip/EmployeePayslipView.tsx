"use client";

import { useCallback, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { LuDownload, LuFileText, LuSend, LuShieldCheck, LuX } from "react-icons/lu";
import { payslipService, PayslipRecord } from "@/services/payslip.service";
import { useLanguage } from "@/context/LanguageContext";
import { INFINITE_PAGE_SIZE, useInfiniteData } from "@/hooks/useInfiniteData";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to load payroll data.";
}

function formatAmount(value: number, currency: string, locale?: string) {
  return `${currency} ${value.toLocaleString(locale)}`;
}

export default function EmployeePayslipView() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [selectedPeriodOverride, setSelectedPeriodOverride] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [questionCategory, setQuestionCategory] = useState("Other");
  const [questionMessage, setQuestionMessage] = useState("");
  const [questionSubmitted, setQuestionSubmitted] = useState(false);
  const [questionSubmitting, setQuestionSubmitting] = useState(false);
  const [downloadingType, setDownloadingType] = useState<"full" | "redacted" | null>(null);

  const fetchPayslipPage = useCallback(async (page: number, limit: number) => {
    const response = await payslipService.getMyPayslips(page, limit);
    return response.data ?? [];
  }, []);
  const {
    data: payslips,
    loading: isLoading,
    loadingMore,
    hasMore,
    error: loadError,
    reload,
    loadMore,
  } = useInfiniteData<PayslipRecord>(fetchPayslipPage);

  const selectedPeriod =
    selectedPeriodOverride &&
    payslips.some((record) => record.periodKey === selectedPeriodOverride)
      ? selectedPeriodOverride
      : payslips[0]?.periodKey || "";

  const currentPay = payslips.find((payslip) => payslip.periodKey === selectedPeriod);
  const employeeFullName = user?.name || currentPay?.employeeName || "";

  const handleDownload = async (type: "full" | "redacted") => {
    if (!currentPay) return;
    setActionError("");
    setDownloadingType(type);
    try {
      const { generateSalarySheetPdf, generateProofOfIncomePdf } = await import(
        "@/lib/salarySheetGenerator"
      );
      const pdfData = {
        employeeName: employeeFullName,
        employeeId: currentPay.employeeId,
        designation: currentPay.designation,
        department: currentPay.department,
        statementPeriod: currentPay.periodLabel,
        payDate: currentPay.payDate,
        currency: currentPay.currency,
        status: currentPay.status,
        netTakeHome: currentPay.netTakeHome.toLocaleString(),
        grossEarnings: currentPay.grossEarnings.toLocaleString(),
        totalDeductions: currentPay.totalDeductions.toLocaleString(),
        differenceVsPrev: currentPay.differenceVsPrev,
        percentageDiff: currentPay.percentageDiff,
        earnings: currentPay.earnings || [],
        deductions: (currentPay.deductions || []).map(({ name, amount }) => ({
          name,
          amount,
        })),
        bankAccount: currentPay.bankAccount,
      };

      if (type === "full") {
        generateSalarySheetPdf(pdfData);
      } else {
        generateProofOfIncomePdf(pdfData);
      }
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setDownloadingType(null);
    }
  };

  const handleSendQuestion = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentPay || !questionMessage.trim()) return;

    setQuestionSubmitting(true);
    setActionError("");
    try {
      await payslipService.submitInquiry({
        periodKey: currentPay.periodKey,
        category: questionCategory,
        message: questionMessage.trim(),
      });
      setQuestionSubmitted(true);
      setQuestionMessage("");
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setQuestionSubmitting(false);
    }
  };

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-slate-500">{t("Loading payslips...")}</p>;
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p>{loadError}</p>
        <button type="button" onClick={() => void reload()} className="mt-3 font-semibold underline">
        {t("Try again")}
        </button>
      </div>
    );
  }

  if (!currentPay) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">{t("Payslips")}</h1>
        <p className="mt-2 text-sm text-slate-500">{t("No payslip records are available for your account.")}</p>
      </div>
    );
  }

  const currency = currentPay.currency || "";
  const identityDetails = [currentPay.designation, currentPay.department].filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t("Payslips")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("Payroll records available for your account.")}</p>
        </div>
        <label className="text-xs font-medium text-slate-500">
          {t("Statement period")}
          <select
            value={currentPay.periodKey}
            onChange={(event) => setSelectedPeriodOverride(event.target.value)}
            className="mt-1 block min-w-48 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800"
          >
            {payslips.map((payslip) => (
              <option key={payslip.periodKey} value={payslip.periodKey}>
                {payslip.periodLabel}
              </option>
            ))}
          </select>
        </label>
      </header>
      {hasMore && (
        <div className="text-right">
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

      {actionError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t(actionError)}
        </p>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row">
          <div>
            <p className="font-semibold text-slate-900">{employeeFullName}</p>
            {identityDetails.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">{identityDetails.join(" · ")}</p>
            )}
          </div>
          <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {t(currentPay.status)}
          </span>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">{t("Net take-home")}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {formatAmount(currentPay.netTakeHome, currency, locale)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t("Gross earnings")}</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {formatAmount(currentPay.grossEarnings, currency, locale)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t("Total deductions")}</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {formatAmount(currentPay.totalDeductions, currency, locale)}
            </p>
          </div>
        </div>
        <p className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
          {currentPay.periodLabel}{currentPay.payDate ? ` · ${t("Paid")} ${currentPay.payDate}` : ""}
          {currency ? ` · ${currency}` : ""}
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">{t("Earnings and deductions")}</h2>
        <div className="mt-4 grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">{t("Earnings")}</h3>
            {(currentPay.earnings || []).length === 0 ? (
              <p className="text-sm text-slate-400">{t("No earning details provided.")}</p>
            ) : currentPay.earnings.map((item, index) => (
              <div key={`${item.name}-${index}`} className="flex justify-between border-b border-slate-100 py-2 text-sm">
                <span className="text-slate-600">{item.name}</span>
                <span className="font-medium text-slate-900">{currency} {item.amount}</span>
              </div>
            ))}
          </div>
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">{t("Deductions")}</h3>
            {(currentPay.deductions || []).length === 0 ? (
              <p className="text-sm text-slate-400">{t("No deduction details provided.")}</p>
            ) : currentPay.deductions.map((item, index) => (
              <div key={`${item.name}-${index}`} className="border-b border-slate-100 py-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">{item.name}</span>
                  <span className="font-medium text-slate-900">{currency} {item.amount}</span>
                </div>
                {item.calcDetails?.map((detail, detailIndex) => (
                  <p key={detailIndex} className="mt-1 text-xs text-slate-500">{detail}</p>
                ))}
                {item.subnote && <p className="mt-1 text-xs text-slate-500">{item.subnote}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {(currentPay.whatChangedSummary || currentPay.changes?.length > 0) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900">{t("Payroll changes")}</h2>
          {currentPay.whatChangedSummary && (
            <p className="mt-2 text-sm text-slate-600">{currentPay.whatChangedSummary}</p>
          )}
          {currentPay.changes?.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 text-xs text-slate-500">
                  <tr>
                    <th className="py-2">{t("Pay item")}</th>
                    <th className="py-2 text-right">{t("Previous")}</th>
                    <th className="py-2 text-right">{currentPay.periodLabel}</th>
                    <th className="py-2 text-right">{t("Effect")}</th>
                  </tr>
                </thead>
                <tbody>
                  {currentPay.changes.map((change, index) => (
                    <tr key={`${change.item}-${index}`} className="border-b border-slate-100">
                      <td className="py-2 text-slate-700">{change.item}</td>
                      <td className="py-2 text-right text-slate-600">{change.prevAmount}</td>
                      <td className="py-2 text-right font-medium text-slate-900">{change.currAmount}</td>
                      <td className="py-2 text-right text-slate-600">{change.effectText}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(currentPay.formulaNote1 || currentPay.formulaNote2) && (
            <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
              {currentPay.formulaNote1 && <p>{currentPay.formulaNote1}</p>}
              {currentPay.formulaNote2 && <p className="mt-1">{currentPay.formulaNote2}</p>}
            </div>
          )}
        </section>
      )}

      <section className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="w-full">
          <h2 className="text-lg font-bold text-slate-900">{t("Export payslip")}</h2>
          <p className="mt-1 text-sm text-slate-500">{t("Choose the payroll details to include in your PDF.")}</p>
        </div>
        <button
          type="button"
          onClick={() => handleDownload("full")}
          disabled={downloadingType !== null}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <LuFileText /> {downloadingType === "full" ? t("Preparing...") : t("Download full payslip")}
        </button>
        <button
          type="button"
          onClick={() => handleDownload("redacted")}
          disabled={downloadingType !== null}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          <LuShieldCheck /> {downloadingType === "redacted" ? t("Preparing...") : t("Download summary")}
        </button>
        <button
          type="button"
          onClick={() => {
            setActionError("");
            setQuestionSubmitted(false);
            setShowQuestionModal(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
        >
          <LuDownload /> {t("Ask payroll a question")}
        </button>
      </section>

      {showQuestionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">{t("Ask payroll a question")}</h2>
              <button type="button" aria-label={t("Close")} onClick={() => setShowQuestionModal(false)}>
                <LuX />
              </button>
            </div>
            {questionSubmitted ? (
              <div className="py-5 text-center">
                <p className="font-semibold text-emerald-700">{t("Question submitted.")}</p>
                <button type="button" className="mt-4 text-sm font-semibold text-sky-700" onClick={() => setShowQuestionModal(false)}>
                  {t("Close")}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSendQuestion} className="space-y-4">
                <label className="block text-xs font-semibold text-slate-700">
                  {t("Category")}
                  <select
                    value={questionCategory}
                    onChange={(event) => setQuestionCategory(event.target.value)}
                    className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="Tax Withholding">{t("Tax withholding")}</option>
                    <option value="Overtime Calculation">{t("Overtime calculation")}</option>
                    <option value="Retirement Contribution">{t("Retirement contribution")}</option>
                    <option value="Bank Account">{t("Payment account")}</option>
                    <option value="Other">{t("Other")}</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  {t("Message")}
                  <textarea
                    required
                    rows={4}
                    value={questionMessage}
                    onChange={(event) => setQuestionMessage(event.target.value)}
                    className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={questionSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <LuSend /> {questionSubmitting ? t("Submitting...") : t("Submit question")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
