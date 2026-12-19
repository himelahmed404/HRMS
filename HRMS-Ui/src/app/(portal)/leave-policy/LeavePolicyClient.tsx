"use client";

import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { LuPlus, LuSave, LuX } from "react-icons/lu";
import { useLanguage } from "@/context/LanguageContext";
import { usePermissions } from "@/hooks/usePermissions";
import {
  leaveService,
  LeavePolicyData,
  LeaveTypePolicyData,
} from "@/services/leave.service";

const createLeaveType = (): LeaveTypePolicyData => ({
  id: `custom-${crypto.randomUUID()}`,
  name: "",
  isPaid: true,
  allowance: 10,
  period: "yearly",
  requestDaysBefore: 0,
  requestDaysAfter: 0,
  noRequestRestrictions: false,
  active: true,
});

export default function LeavePolicyPage() {
  const { t } = useLanguage();
  const { hasPermission } = usePermissions();
  const canManagePolicy = hasPermission("manageLeaveBalance");
  const [policy, setPolicy] = useState<LeavePolicyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!canManagePolicy) return;

    let active = true;
    leaveService
      .getPolicy()
      .then((response) => {
        if (!active) return;
        if (!response.data) throw new Error("Organization leave policy is unavailable.");
        setPolicy(response.data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setMessage({
          type: "error",
          text:
            error instanceof Error
              ? error.message
              : "Failed to load organization leave policy.",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canManagePolicy]);

  const updateType = (id: string, changes: Partial<LeaveTypePolicyData>) => {
    setPolicy((current) =>
      current
        ? {
            ...current,
            leaveTypes: current.leaveTypes.map((type) =>
              type.id === id ? { ...type, ...changes } : type,
            ),
          }
        : current,
    );
  };

  const addType = () => {
    setPolicy((current) =>
      current
        ? { ...current, leaveTypes: [...current.leaveTypes, createLeaveType()] }
        : current,
    );
  };

  const removeDraftType = (id: string) => {
    setPolicy((current) =>
      current
        ? { ...current, leaveTypes: current.leaveTypes.filter((type) => type.id !== id) }
        : current,
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!policy || !canManagePolicy) return;
    setMessage(null);

    const activeTypes = policy.leaveTypes.filter((type) => type.active);
    const normalizedNames = activeTypes.map((type) => type.name.trim().toLocaleLowerCase());
    const validTypes =
      activeTypes.length > 0 &&
      activeTypes.every(
        (type) =>
          type.name.trim().length > 0 &&
          type.name.trim().length <= 60 &&
          Number.isFinite(type.allowance) &&
          type.allowance >= 0 &&
          Number.isInteger(type.allowance * 2) &&
          Number.isInteger(type.requestDaysBefore) &&
          type.requestDaysBefore >= 0 &&
          Number.isInteger(type.requestDaysAfter) &&
          type.requestDaysAfter >= 0 &&
          (type.period !== "unlimited" || type.allowance === 0),
      ) &&
      new Set(normalizedNames).size === normalizedNames.length;
    if (!validTypes) {
      setMessage({
        type: "error",
        text: "Use unique names, non-negative limits, and whole-day request rules. Unlimited leave must have a zero allowance.",
      });
      return;
    }

    setSaving(true);
    try {
      const response = await leaveService.updatePolicy(policy);
      if (!response.data) throw new Error("The updated leave policy was not returned.");
      setPolicy(response.data);
      setMessage({ type: "success", text: "Organization leave policy saved." });
    } catch (error: unknown) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Failed to save organization leave policy.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!canManagePolicy) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        {t("You do not have permission to manage the organization leave policy.")}
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>{t("Leave management")} | EuITSols HRMS</title>
      </Helmet>

      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t("Leave management")}</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              {t("Create and manage organization-wide leave types, allowance cycles, and request rules.")}
            </p>
          </div>
          <button
            type="button"
            onClick={addType}
            disabled={loading || saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <LuPlus aria-hidden="true" />
            {t("Add leave type")}
          </button>
        </header>

        {message && (
          <div
            role={message.type === "error" ? "alert" : "status"}
            className={`rounded-xl border px-4 py-3 text-sm ${
              message.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {t(message.text)}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {loading ? (
            <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
              {t("Loading leave policy...")}
            </p>
          ) : policy ? (
            <>
              <p className="rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-xs text-sky-800">
                {t("Annual and monthly allowances reset by calendar year or month. Existing requests keep their leave type even if you rename or archive it.")}
              </p>

              {policy.leaveTypes.map((type) => (
                <section
                  key={type.id}
                  className={`space-y-5 rounded-2xl border bg-white p-5 sm:p-6 ${
                    type.active ? "border-slate-200" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <label className="min-w-[220px] flex-1 text-xs font-semibold text-slate-700">
                      {t("Leave type name")}
                      <input
                        type="text"
                        required={type.active}
                        maxLength={60}
                        value={type.name}
                        onChange={(event) => updateType(type.id, { name: event.target.value })}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                    </label>
                    <label className="inline-flex items-center gap-2 pt-6 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={type.active}
                        onChange={(event) => updateType(type.id, { active: event.target.checked })}
                        className="rounded border-slate-300"
                      />
                      {type.active ? t("Available for requests") : t("Archived")}
                    </label>
                    {type.id.startsWith("custom-") && (
                      <button
                        type="button"
                        onClick={() => removeDraftType(type.id)}
                        aria-label={`${t("Remove")} ${type.name || t("new leave type")}`}
                        className="mt-5 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                      >
                        <LuX aria-hidden="true" />
                        {t("Remove")}
                      </button>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className="text-xs font-medium text-slate-700">
                      {t("Allowance cycle")}
                      <select
                        value={type.period}
                        onChange={(event) => {
                          const period = event.target.value as LeaveTypePolicyData["period"];
                          updateType(type.id, {
                            period,
                            allowance: period === "unlimited" ? 0 : type.allowance || 1,
                          });
                        }}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                      >
                        <option value="yearly">{t("Per calendar year")}</option>
                        <option value="monthly">{t("Per calendar month")}</option>
                        <option value="unlimited">{t("Unlimited")}</option>
                      </select>
                    </label>

                    <label className="text-xs font-medium text-slate-700">
                      {t("Days per cycle")}
                      <input
                        type="number"
                        min="0"
                        max="3650"
                        step="0.5"
                        required={type.active && type.period !== "unlimited"}
                        disabled={type.period === "unlimited"}
                        value={type.period === "unlimited" ? 0 : type.allowance}
                        onChange={(event) =>
                          updateType(type.id, { allowance: Number(event.target.value) })
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                      />
                    </label>

                    <label className="inline-flex items-center gap-2 self-end pb-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={type.isPaid}
                        onChange={(event) => updateType(type.id, { isPaid: event.target.checked })}
                        className="rounded border-slate-300"
                      />
                      {t("Paid leave")}
                    </label>
                  </div>

                  <fieldset className="space-y-3 border-t border-slate-100 pt-4">
                    <legend className="text-xs font-semibold text-slate-800">
                      {t("Request date conditions")}
                    </legend>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={type.noRequestRestrictions}
                        onChange={(event) =>
                          updateType(type.id, { noRequestRestrictions: event.target.checked })
                        }
                        className="rounded border-slate-300"
                      />
                      {t("No request date restrictions")}
                    </label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-xs font-medium text-slate-700">
                        {t("Minimum days before leave")}
                        <input
                          type="number"
                          min="0"
                          max="3650"
                          step="1"
                          disabled={type.noRequestRestrictions}
                          value={type.requestDaysBefore}
                          onChange={(event) =>
                            updateType(type.id, { requestDaysBefore: Number(event.target.value) })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </label>
                      <label className="text-xs font-medium text-slate-700">
                        {t("Maximum days after leave")}
                        <input
                          type="number"
                          min="0"
                          max="3650"
                          step="1"
                          disabled={type.noRequestRestrictions}
                          value={type.requestDaysAfter}
                          onChange={(event) =>
                            updateType(type.id, { requestDaysAfter: Number(event.target.value) })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {t("Rules use calendar days: future requests need the minimum notice, and past-date requests must fall within the after-leave window.")}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {t("No request date restrictions only disables these date-window rules; quota and approval checks still apply.")}
                    </p>
                  </fieldset>
                </section>
              ))}

              <div className="flex justify-end border-t border-slate-200 pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <LuSave aria-hidden="true" />
                  {saving ? t("Saving...") : t("Save policy")}
                </button>
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
              {t("Leave policy could not be loaded.")}
            </p>
          )}
        </form>
      </div>
    </>
  );
}
