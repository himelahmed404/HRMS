"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  LuCalendar,
  LuChevronDown,
  LuUpload,
  LuClock,
  LuX,
  LuFileText,
  LuCircleAlert,
  LuCircleCheck,
} from "react-icons/lu";
import {
  leaveService,
  LeaveBalanceData,
  LeavePolicyData,
  LeaveRequestRecord,
  DurationType,
} from "@/services/leave.service";
import {
  getCalendarDateKey,
  getShiftWeekday,
  getWeekdayName,
  parseDateOnly,
} from "@/utils/workSchedule";
import { useLanguage } from "@/context/LanguageContext";
import { INFINITE_PAGE_SIZE } from "@/hooks/useInfiniteData";

export default function EmployeeLeaveRequestView() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const numberFormat = new Intl.NumberFormat(locale);
  const [leavePolicy, setLeavePolicy] = useState<LeavePolicyData | null>(null);
  const [policyLoading, setPolicyLoading] = useState(true);
  const [policyError, setPolicyError] = useState("");
  const formatDate = (value: string) => {
    const date = parseDateOnly(value);
    return date ? date.toLocaleDateString(locale) : value;
  };
  // Balance state
  const [balance, setBalance] = useState<LeaveBalanceData | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [balanceError, setBalanceError] = useState("");
  const [workSchedule, setWorkSchedule] = useState<{
    offDay: number | null;
    shiftTitle: string | null;
  } | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState("");

  // History modal state
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [myRequests, setMyRequests] = useState<LeaveRequestRecord[]>([]);
  const [highlightedRequestId, setHighlightedRequestId] = useState<string | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isLoadingMoreHistory, setIsLoadingMoreHistory] = useState(false);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyError, setHistoryError] = useState("");

  // Form states
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [durationType, setDurationType] = useState<DurationType>("Full Day");
  const [reason, setReason] = useState<string>("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [handoverPeer, setHandoverPeer] = useState<string>("");
  const [emergencyContact, setEmergencyContact] = useState<string>("");

  // File input ref
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Submission feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Load balances and existing requests on mount
  useEffect(() => {
    let active = true;
    async function loadData() {
      setBalanceLoading(true);
      setBalanceError("");
      try {
        const balRes = await leaveService.getBalances();
        if (active) {
          setBalance(balRes?.data || null);
          if (!balRes?.data) setBalanceError("Leave balance data is unavailable.");
        }
      } catch (error: unknown) {
        if (active) {
          setBalance(null);
          setBalanceError(error instanceof Error ? error.message : "Unable to load leave balances.");
        }
      } finally {
        if (active) setBalanceLoading(false);
      }
    }
    void loadData();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    leaveService
      .getPolicy()
      .then((response) => {
        if (!active) return;
        if (!response.data) throw new Error("Organization leave policy is unavailable.");
        setLeavePolicy(response.data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setPolicyError(
          error instanceof Error ? error.message : "Unable to load leave policy.",
        );
      })
      .finally(() => {
        if (active) setPolicyLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;

    leaveService
      .getWorkSchedule()
      .then((res) => {
        if (!active) return;
        if (!res.data) throw new Error("Assigned shift schedule is unavailable.");
        setWorkSchedule(res.data);
        setScheduleError("");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setWorkSchedule(null);
        setScheduleError(
          error instanceof Error ? error.message : "Unable to load the assigned shift schedule.",
        );
      })
      .finally(() => {
        if (active) setScheduleLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    setHistoryError("");
    setShowHistoryModal(true);
    try {
      const res = await leaveService.getMyRequests(1, INFINITE_PAGE_SIZE);
      if (res?.data) {
        setMyRequests(res.data);
        setHistoryPage(1);
        setHistoryHasMore(res.data.length === INFINITE_PAGE_SIZE);
      } else {
        setMyRequests([]);
        setHistoryHasMore(false);
      }
    } catch (error: unknown) {
      setHistoryError(error instanceof Error ? error.message : "Unable to load leave requests.");
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const loadMoreHistory = async () => {
    if (isLoadingMoreHistory || !historyHasMore) return;
    setIsLoadingMoreHistory(true);
    setHistoryError("");
    try {
      const nextPage = historyPage + 1;
      const response = await leaveService.getMyRequests(nextPage, INFINITE_PAGE_SIZE);
      const pageData = response.data ?? [];
      setMyRequests((current) => [...current, ...pageData]);
      setHistoryPage(nextPage);
      setHistoryHasMore(pageData.length === INFINITE_PAGE_SIZE);
    } catch (error: unknown) {
      setHistoryError(error instanceof Error ? error.message : "Unable to load leave requests.");
    } finally {
      setIsLoadingMoreHistory(false);
    }
  };

  useEffect(() => {
    const requestId = new URLSearchParams(window.location.search).get("requestId");
    if (!requestId) return;
    void Promise.resolve().then(() => {
      setHighlightedRequestId(requestId);
      void loadHistory();
    });
  }, [loadHistory]);

  const selectedLeaveType = leavePolicy?.leaveTypes.find(
    (type) => type.id === leaveTypeId && type.active,
  ) ?? null;
  const selectedLeaveBalance =
    balance?.entries.find((entry) => entry.leaveTypeId === leaveTypeId) ?? null;

  const requestDateError = useMemo(() => {
    if (!selectedLeaveType || selectedLeaveType.noRequestRestrictions || !startDate) return "";
    const today = getCalendarDateKey(new Date());
    const todayDate = new Date(`${today}T00:00:00Z`);
    const earliest = new Date(todayDate);
    earliest.setUTCDate(earliest.getUTCDate() + selectedLeaveType.requestDaysBefore);
    const latestPast = new Date(todayDate);
    latestPast.setUTCDate(latestPast.getUTCDate() - selectedLeaveType.requestDaysAfter);
    const earliestKey = earliest.toISOString().slice(0, 10);
    const latestPastKey = latestPast.toISOString().slice(0, 10);
    const allowedFuture = startDate >= earliestKey;
    const allowedPast = startDate <= today && startDate >= latestPastKey;
    if (allowedFuture || allowedPast) return "";
    return `${selectedLeaveType.name} requests require ${selectedLeaveType.requestDaysBefore} day(s) of advance notice, or must be submitted within ${selectedLeaveType.requestDaysAfter} day(s) after the leave date.`;
  }, [selectedLeaveType, startDate]);

  const calculation = useMemo(() => {
    if (!startDate || !endDate || !workSchedule || !balance || !selectedLeaveType) return null;

    const start = parseDateOnly(startDate);
    const end = parseDateOnly(endDate);

    if (!start || !end || start > end) {
      return null;
    }

    let workingDaysCount = 0;
    let offDaysCount = 0;
    const cur = new Date(start);

    while (cur <= end) {
      if (workSchedule.offDay === getShiftWeekday(cur)) {
        offDaysCount++;
      } else {
        workingDaysCount++;
      }
      cur.setDate(cur.getDate() + 1);
    }

    if (durationType === "First Half" || durationType === "Second Half") {
      if (startDate !== endDate) return null;
      workingDaysCount = workingDaysCount > 0 ? 0.5 : 0;
    }

    const totalDeduction = workingDaysCount;
    const remainingAfter =
      selectedLeaveType.period === "unlimited" || selectedLeaveBalance?.remaining === null
        ? null
        : selectedLeaveBalance
          ? selectedLeaveBalance.remaining - totalDeduction
          : null;

    return {
      workingDaysCount,
      offDaysCount,
      totalDeduction,
      remainingAfter,
      isExceeded: remainingAfter !== null && remainingAfter < 0,
    };
  }, [startDate, endDate, durationType, selectedLeaveBalance, selectedLeaveType, balance, workSchedule]);

  const isInvalidHalfDayRange =
    durationType !== "Full Day" && Boolean(startDate && endDate) && startDate !== endDate;

  const isFormValid =
    selectedLeaveType !== null &&
    balance !== null &&
    startDate !== "" &&
    endDate !== "" &&
    reason.trim().length >= 10 &&
    reason.trim().length <= 500 &&
    !scheduleLoading &&
    !scheduleError &&
    workSchedule !== null &&
    !policyLoading &&
    leavePolicy !== null &&
    !policyError &&
    !isInvalidHalfDayRange &&
    !requestDateError &&
    calculation !== null &&
    calculation.totalDeduction > 0 &&
    !calculation.isExceeded &&
    (selectedLeaveType?.period === "unlimited" || selectedLeaveBalance !== null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) {
        setErrorMessage("File size exceeds 5MB limit.");
        e.target.value = "";
        return;
      }
      setErrorMessage("");
      setAttachment(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || !calculation) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const res = await leaveService.applyLeave({
        leaveTypeId,
        startDate,
        endDate,
        durationType,
        reason: reason.trim(),
        attachmentName: attachment ? attachment.name : undefined,
        handoverPeer: handoverPeer || undefined,
        emergencyContact: emergencyContact || undefined,
      });

      if (res?.data) {
        setSubmitSuccess(true);
        // Refresh balances
        const balRes = await leaveService.getBalances();
        if (balRes?.data) setBalance(balRes.data);

        // Reset form after delay
        setTimeout(() => {
          setSubmitSuccess(false);
          setLeaveTypeId("");
          setStartDate("");
          setEndDate("");
          setDurationType("Full Day");
          setReason("");
          setAttachment(null);
          setHandoverPeer("");
          setEmergencyContact("");
        }, 2200);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to submit leave request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{t("Leave request")}</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t("Plan your time away and see your balance before you submit.")}
          </p>
        </div>

        <button
          type="button"
          onClick={loadHistory}
          className="self-start sm:self-auto bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-2xs transition cursor-pointer"
        >
          {t("My requests")}
        </button>
      </div>

      {/* Leave balances reflect the organization's current policy cycle. */}
      {balanceError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {t(balanceError)}
        </p>
      )}
      {policyError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {t(policyError)}
        </p>
      )}
      {policyLoading && (
        <p role="status" className="text-xs text-slate-500">
          {t("Loading organization leave policy...")}
        </p>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {balanceLoading ? (
          <p className="text-xs text-slate-500">{t("Loading leave balances...")}</p>
        ) : balance?.entries.length ? (
          balance.entries.map((entry) => (
            <div
              key={entry.leaveTypeId}
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
            >
              <p className="text-xs font-semibold text-slate-500">{t(entry.name)}</p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {entry.remaining === null
                  ? t("Unlimited")
                  : `${numberFormat.format(entry.remaining)} ${t("days")}`}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {entry.total === null
                  ? t("No balance limit")
                  : `${t("of")} ${numberFormat.format(entry.total)} ${t("days per")} ${
                      entry.period === "yearly" ? t("year") : t("month")
                    }`}
              </p>
              {entry.periodKey && (
                <p className="mt-1 text-[11px] text-slate-400">
                  {t("Current cycle")}: {entry.periodKey}
                </p>
              )}
            </div>
          ))
        ) : (
          <p className="text-xs text-slate-500">{t("No active leave types are available.")}</p>
        )}
      </div>

      {/* 3. Main Container: Request Time Off */}
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
        {/* Header Bar */}
        <div className="p-6 sm:p-7 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {t("Request time off")}
          </h2>
          <span className="text-xs text-slate-400 font-medium">
            {t("* Required fields")}
          </span>
        </div>

        {/* Success Alert Banner */}
        {submitSuccess && (
          <div role="status" aria-live="polite" className="mx-6 mt-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-emerald-800 text-xs font-medium animate-fadeIn">
            <LuCircleCheck className="text-lg text-emerald-600 shrink-0" />
            <span>
              {t("Your leave request has been successfully submitted and forwarded to your Line Manager for review.")}
            </span>
          </div>
        )}

        {/* Error Alert Banner */}
        {errorMessage && (
          <div role="alert" className="mx-6 mt-6 p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-rose-800 text-xs font-medium animate-fadeIn">
            <LuCircleAlert className="text-lg text-rose-600 shrink-0" />
            <span>{t(errorMessage)}</span>
          </div>
        )}

        {scheduleError ? (
          <div
            role="alert"
            className="mx-6 mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800"
          >
            {t("Unable to load your assigned shift schedule:")} {t(scheduleError)} {t("Leave requests are disabled until it is available.")}
          </div>
        ) : scheduleLoading ? (
          <p role="status" className="mx-6 mt-6 text-xs text-slate-500">
            {t("Loading your assigned shift schedule...")}
          </p>
        ) : workSchedule ? (
          <p className="mx-6 mt-6 text-xs text-slate-500">
            {workSchedule.shiftTitle
              ? `${t("Shift:")} ${workSchedule.shiftTitle} · `
              : `${t("No shift assigned")} · `}
            {t("Weekly off:")} {t(getWeekdayName(workSchedule.offDay))}
            {workSchedule.offDay === null
              ? ` (${t("all dates count as working days")})`
              : ""}
          </p>
        ) : null}

        <form onSubmit={handleSubmit}>
          {/* Main Grid: Left Form (7 cols) + Right Deduction Preview (5 cols) */}
          <div className="p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Form Fields */}
            <div className="lg:col-span-8 space-y-6">
              {/* Field 1: Leave Type */}
              <div>
                <label htmlFor="leave-type" className="block text-xs font-bold text-slate-900 mb-2">
                  {t("Leave type")} *
                </label>
                <div className="relative">
                  <select
                    id="leave-type"
                    value={leaveTypeId}
                    onChange={(e) => setLeaveTypeId(e.target.value)}
                    className="w-full appearance-none bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#0084f4] transition shadow-2xs pr-10 cursor-pointer"
                    required
                  >
                    <option value="">{t("Select a leave type")}</option>
                    {(leavePolicy?.leaveTypes ?? [])
                      .filter((type) => type.active)
                      .map((type) => {
                        const typeBalance = balance?.entries.find(
                          (entry) => entry.leaveTypeId === type.id,
                        );
                        const balanceLabel =
                          typeBalance?.remaining === null
                            ? t("Unlimited")
                            : typeBalance
                              ? `${numberFormat.format(typeBalance.remaining ?? 0)} ${t("days remaining")}`
                              : t(type.period === "yearly" ? "Per year" : "Per month");
                        return (
                          <option key={type.id} value={type.id}>
                            {t(type.name)} · {t(type.isPaid ? "Paid" : "Unpaid")} · {balanceLabel}
                          </option>
                        );
                      })}
                  </select>
                  <LuChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none" />
                </div>
              </div>

              {/* Field 2: Dates Row (Start Date & End Date) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="leave-start-date" className="block text-xs font-bold text-slate-900 mb-2">
                    {t("Start date")} *
                  </label>
                  <div className="relative">
                    <input
                      id="leave-start-date"
                      type="date"
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (!endDate || e.target.value > endDate) {
                          setEndDate(e.target.value);
                        }
                      }}
                      className="w-full bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#0084f4] transition shadow-2xs cursor-pointer"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="leave-end-date" className="block text-xs font-bold text-slate-900 mb-2">
                    {t("End date")} *
                  </label>
                  <div className="relative">
                    <input
                      id="leave-end-date"
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-[#0084f4] transition shadow-2xs cursor-pointer"
                      required
                    />
                  </div>
                </div>
              </div>
              {selectedLeaveType && (
                <p className="text-xs text-slate-500">
                  {selectedLeaveType.noRequestRestrictions
                    ? t("No request date conditions apply to this leave type.")
                    : `${t("Minimum notice:")} ${selectedLeaveType.requestDaysBefore} ${t("days before")} · ${t("Past requests allowed for")} ${selectedLeaveType.requestDaysAfter} ${t("days after")}.`}
                </p>
              )}
              {requestDateError && (
                <p role="alert" className="text-xs text-rose-600">
                  {t(requestDateError)}
                </p>
              )}

              {/* Field 3: Duration Type */}
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-2">
                  {t("Duration type")} *
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {(["Full Day", "First Half", "Second Half"] as DurationType[]).map((type) => (
                    <label
                      key={type}
                      className={`flex items-center gap-2.5 border rounded-xl px-3 py-2.5 text-xs sm:text-sm font-medium transition cursor-pointer ${
                        durationType === type
                          ? "border-[#0084f4] bg-sky-50/50 text-[#0084f4]"
                          : "border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="durationType"
                        value={type}
                        checked={durationType === type}
                        onChange={() => setDurationType(type)}
                        className="text-[#0084f4] focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                      <span>{t(type)}</span>
                    </label>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5 font-medium">
                  {t("Half-day leave is available for a single date only.")}
                </p>
                {isInvalidHalfDayRange && (
                  <p role="alert" className="mt-2 text-xs text-rose-600">
                    {t("Choose the same start and end date for a half-day request.")}
                  </p>
                )}
              </div>

              {/* Field 4: Reason / Notes */}
              <div>
                <label htmlFor="leave-reason" className="block text-xs font-bold text-slate-900 mb-2">
                  {t("Reason / Notes")} *
                </label>
                <textarea
                  id="leave-reason"
                  rows={4}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t("Briefly explain why you need leave.")}
                  maxLength={500}
                  className="w-full bg-white border border-slate-200/90 rounded-xl p-3.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0084f4] transition shadow-2xs resize-none"
                  required
                />
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1 font-medium">
                  <span>{t("10–500 characters")}</span>
                  <span>{numberFormat.format(reason.length)} / {numberFormat.format(500)}</span>
                </div>
              </div>

              {/* Field 5: Attachment Dropzone */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="leave-attachment" className="block text-xs font-bold text-slate-900">
                    {t("Attachment")}
                  </label>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {t("File contents are not uploaded; only the filename is saved.")}
                  </span>
                </div>

                <input
                  id="leave-attachment"
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf,.png,.jpg,.jpeg"
                  className="hidden"
                />

                {attachment ? (
                  <div className="border border-sky-200 bg-sky-50/50 rounded-xl p-3.5 flex items-center justify-between text-xs text-sky-900">
                    <div className="flex items-center gap-2">
                      <LuFileText className="text-base text-[#0084f4]" />
                      <span className="font-semibold">{attachment.name}</span>
                      <span className="text-slate-400 text-[11px]">
                        ({numberFormat.format(Math.round(attachment.size / 1024))} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={t("Remove attachment")}
                      onClick={() => setAttachment(null)}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded-md transition cursor-pointer"
                    >
                      <LuX />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full border border-slate-200/90 hover:border-[#0084f4] rounded-xl p-5 text-left cursor-pointer transition bg-slate-50/40 hover:bg-sky-50/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 group flex items-center gap-4"
                  >
                    <div className="w-10 h-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-500 group-hover:text-[#0084f4] shrink-0 transition">
                      <LuUpload className="text-lg" />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-semibold text-[#0084f4] hover:underline">
                        {t("Choose a file")}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        .pdf, .png, .jpeg · {t("Up to 5 MB per file")}
                      </p>
                    </div>
                  </button>
                )}
              </div>

              {/* Divider */}
              <div className="border-t border-slate-100 pt-2" />

              {/* Field 6: While you're away */}
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {t("While you’re away")}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5 mb-4">
                  {t("Optional details to help your team stay in touch.")}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Work Handover Peer */}
                  <div>
                    <label htmlFor="leave-handover-peer" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t("Work handover peer (optional)")}
                    </label>
                    <input
                      id="leave-handover-peer"
                      type="text"
                      value={handoverPeer}
                      onChange={(event) => setHandoverPeer(event.target.value)}
                      placeholder={t("Enter colleague name")}
                      className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 shadow-2xs focus:border-[#0084f4] focus:outline-none"
                    />
                  </div>

                  {/* Emergency Contact */}
                  <div>
                    <label htmlFor="leave-emergency-contact" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t("Emergency contact (optional)")}
                    </label>
                    <input
                      id="leave-emergency-contact"
                      type="tel"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder={t("Enter international phone number")}
                      className="w-full bg-white border border-slate-200/90 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0084f4] transition shadow-2xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Deduction Preview Panel */}
            <div className="lg:col-span-4">
              <div className="bg-[#f8fafc] border border-slate-200/80 rounded-2xl p-5 space-y-4 sticky top-24">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {t("Deduction preview")}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {t("Choose a leave type and dates to see how your balance changes.")}
                  </p>
                </div>

                <div className="border-t border-slate-200/80 pt-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">{t("Leave type")}</span>
                    <span className="font-semibold text-slate-800">
                      {selectedLeaveType ? t(selectedLeaveType.name) : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">{t("Dates")}</span>
                    <span className="font-semibold text-slate-800 truncate max-w-[150px]">
                      {startDate && endDate ? `${formatDate(startDate)} → ${formatDate(endDate)}` : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">{t("Duration")}</span>
                    <span className="font-semibold text-slate-800">
                      {startDate && endDate ? t(durationType) : "—"}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-200/80 pt-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">{t("Calculated Working Days")}</span>
                    <span className="font-semibold text-slate-800">
                      {calculation ? `${numberFormat.format(calculation.workingDaysCount)} ${t("days")}` : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">{t("Weekly off days")}</span>
                    <span className="font-semibold text-slate-800">
                      {calculation ? `${numberFormat.format(calculation.offDaysCount)} ${t("days")}` : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">{t("Policy adjustments")}</span>
                    <span className="font-semibold text-slate-800">
                      {calculation ? t("None") : "—"}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-200/80 pt-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-700 font-bold">
                      {t(
                        selectedLeaveType?.period === "unlimited"
                          ? "Leave days requested"
                          : "Total balance deduction",
                      )}
                    </span>
                    <span className="font-bold text-slate-900 text-sm">
                      {calculation ? `–${numberFormat.format(calculation.totalDeduction)} ${t("days")}` : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-700 font-bold">
                      {t("Balance after request")}
                    </span>
                    <span
                      className={`font-bold text-sm ${
                        calculation?.isExceeded
                          ? "text-rose-600"
                          : calculation
                          ? "text-emerald-600"
                          : "text-slate-900"
                      }`}
                    >
                      {calculation
                        ? calculation.isExceeded
                          ? t("Quota exceeded")
                          : calculation.remainingAfter === null
                            ? t("No balance limit")
                            : `${numberFormat.format(calculation.remainingAfter)} ${t("days")}`
                        : "—"}
                    </span>
                  </div>
                </div>

                {!calculation && (
                  <div className="flex items-center gap-2 text-xs text-slate-400 pt-2 border-t border-slate-200/60">
                    <LuCalendar className="text-sm shrink-0" />
                    <span>{t("Awaiting leave type and dates")}</span>
                  </div>
                )}
                {calculation?.totalDeduction === 0 && (
                  <p role="alert" className="pt-2 text-xs text-rose-600">
                    {t("The selected dates only include your shift's weekly off day.")}
                  </p>
                )}

                {/* What happens next box */}
                <div className="border-t border-slate-200/80 pt-4">
                  <h4 className="text-xs font-bold text-slate-900">
                    {t("What happens next?")}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {t("Your request goes to your Line Manager for approval. Follow its progress in My requests.")}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Card Action Footer */}
          <div className="border-t border-slate-200/90 p-5 sm:px-7 bg-[#f8fafc] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-900">
                {t("Complete the required fields to submit")}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {t("Review your dates and deduction before sending your request.")}
              </p>
            </div>

            <button
              type="submit"
              disabled={!isFormValid || isSubmitting}
              className={`text-xs sm:text-sm font-semibold px-6 py-2.5 rounded-xl shadow-xs transition cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${
                isFormValid
                  ? "bg-[#0084f4] hover:bg-[#0070d1] text-white"
                  : "bg-slate-200 text-slate-500"
              }`}
            >
              {isSubmitting ? t("Submitting...") : t("Submit request")}
            </button>
          </div>
        </form>
      </div>

      {/* 4. My Requests / Leave History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fadeIn">
          <div role="dialog" aria-modal="true" aria-labelledby="leave-history-title" className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 shadow-xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <LuClock className="text-[#0084f4] text-lg" />
                <h3 id="leave-history-title" className="text-base font-bold text-slate-900">
                  {t("My Leave Requests History")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <LuX className="text-lg" />
                <span className="sr-only">{t("Close dialog")}</span>
              </button>
            </div>

            {isLoadingHistory ? (
              <div className="py-12 flex justify-center text-sky-500">
                <span className="loading loading-spinner loading-md"></span>
              </div>
            ) : historyError && myRequests.length === 0 ? (
              <p role="alert" className="py-8 text-center text-xs text-rose-600">{t(historyError)}</p>
            ) : myRequests.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                {t("No leave requests submitted yet.")}
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 text-xs">
                {historyError && (
                  <p role="alert" className="py-2 text-center text-rose-600">
                    {t(historyError)}
                  </p>
                )}
                {myRequests.map((req) => (
                  <div
                    key={req._id}
                    className={`py-3.5 flex items-center justify-between rounded-lg px-2 ${
                      req._id === highlightedRequestId ? "bg-sky-50 ring-1 ring-sky-200" : ""
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900">{t(req.leaveType)}</p>
                      <p className="text-slate-500 mt-0.5">
                        {formatDate(req.startDate)} → {formatDate(req.endDate)} ({numberFormat.format(req.workingDays)} {t("working days")} · {t(req.durationType)})
                      </p>
                      <p className="text-slate-400 mt-0.5 italic truncate max-w-md">
                        &quot;{req.reason}&quot;
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          req.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : req.status === "REJECTED"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : req.status === "CANCELLED"
                              ? "bg-slate-100 text-slate-600 border border-slate-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {t(req.status)}
                      </span>
                    </div>
                  </div>
                ))}
                {historyHasMore && (
                  <button
                    type="button"
                    disabled={isLoadingMoreHistory}
                    onClick={() => void loadMoreHistory()}
                    className="w-full py-3 text-center font-semibold text-sky-700 disabled:opacity-50"
                  >
                    {isLoadingMoreHistory ? t("Loading...") : t("Load more requests")}
                  </button>
                )}
              </div>
            )}

            <div className="border-t border-slate-100 pt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                {t("Close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
