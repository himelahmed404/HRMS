"use client";

import { useCallback, useEffect, useState } from "react";
import { holidayService } from "@/services/holiday.service";
import { HolidayInterface } from "@/types/holiday.types";
import DataTable, { Column } from "@/components/ui/DataTable";
import Can from "@/components/guards/Can";
import { FaPlus, FaCalendarDay } from "react-icons/fa6";
import { useLanguage } from "@/context/LanguageContext";
import { useInfiniteData } from "@/hooks/useInfiniteData";

export default function HolidayTable() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const fetchHolidays = useCallback(async (page: number, limit: number) => {
    const response = await holidayService.getAll(undefined, undefined, page, limit);
    return response.data || [];
  }, []);
  const {
    data: holidays,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    reload: loadHolidays,
    loadMore,
  } = useInfiniteData(fetchHolidays);

  const columns: Column<HolidayInterface>[] = [
    {
      header: t("Holiday (English / বাংলা)"),
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
            <FaCalendarDay className="text-sm" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">{row.titleEn}</p>
            <p className="text-xs text-slate-400 font-sans">{row.titleBn}</p>
          </div>
        </div>
      ),
    },
    {
      header: t("Type"),
      accessorKey: "type",
      cell: (row) => (
        <span className="capitalize text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
          {t(row.type.charAt(0).toUpperCase() + row.type.slice(1))}
        </span>
      ),
    },
    {
      header: t("Dates"),
      cell: (row) => (
        <span className="text-xs font-mono">
          {new Date(row.startDate).toLocaleDateString(locale)} — {new Date(row.endDate).toLocaleDateString(locale)}
        </span>
      ),
    },
    {
      header: t("Notes"),
      accessorKey: "notes",
      cell: (row) => <span className="text-xs text-slate-400">{row.notes || "-"}</span>,
    },
    {
      header: t("Actions"),
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Can permission="updateHoliday">
            <button
              type="button"
              onClick={() => openEditHoliday(row)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              {t("Edit")}
            </button>
          </Can>
          <Can permission="deleteHoliday">
            <button
              type="button"
              onClick={() => handleDeleteHoliday(row._id)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-red-200 text-red-600 hover:bg-red-50"
            >
              {t("Delete")}
            </button>
          </Can>
        </div>
      ),
    },
  ];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHolidayId, setEditingHolidayId] = useState<string | null>(null);
  const [titleEn, setTitleEn] = useState("");
  const [type, setType] = useState("national");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const openEditHoliday = (holiday: HolidayInterface) => {
    setEditingHolidayId(holiday._id);
    setTitleEn(holiday.titleEn || "");
    setType(holiday.type || "national");
    setStartDate(new Date(holiday.startDate).toISOString().slice(0, 10));
    setEndDate(new Date(holiday.endDate).toISOString().slice(0, 10));
    setNotes(holiday.notes || "");
    setFormError("");
    setIsModalOpen(true);
  };

  const handleDeleteHoliday = async (id: string) => {
    await holidayService.delete(id);
    await loadHolidays();
  };

  const handleSaveHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      const payload = {
        titleEn: titleEn.trim(),
        type,
        startDate,
        endDate,
        notes: notes.trim(),
      };
      if (editingHolidayId) {
        await holidayService.update(editingHolidayId, payload);
      } else {
        await holidayService.create(payload);
      }
      setTitleEn("");
      setType("national");
      setStartDate("");
      setEndDate("");
      setNotes("");
      setEditingHolidayId(null);
      setIsModalOpen(false);
      await loadHolidays();
    } catch (error: unknown) {
      setFormError(
        error instanceof Error ? error.message : "Failed to save holiday.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t("Holiday Calendar")}</h2>
          <p className="text-xs text-slate-500">{t("Official company and national holidays")}</p>
        </div>

        <Can permission="createHoliday">
          <button
            type="button"
            onClick={() => {
              setEditingHolidayId(null);
              setTitleEn("");
              setType("national");
              setStartDate("");
              setEndDate("");
              setNotes("");
              setFormError("");
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <FaPlus className="text-xs" />
            {t("Add Holiday")}
          </button>
        </Can>
      </div>

      {loadError && <p role="alert" className="text-xs text-red-700">{t(loadError)}</p>}
      <DataTable
        columns={columns}
        data={holidays}
        isLoading={loading}
        emptyMessage={t("No holidays scheduled.")}
        hasMore={hasMore}
        isLoadingMore={loadingMore}
        loadMoreError={loadError}
        onLoadMore={loadMore}
        onRetryLoadMore={loadMore}
      />

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {editingHolidayId ? t("Edit Holiday") : t("Add Holiday")}
            </h3>
            {formError && (
              <p role="alert" className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{t(formError)}</p>
            )}
            <form onSubmit={handleSaveHoliday} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Title")}</label>
                <input
                  type="text"
                  required
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder={t("e.g. Independence Day")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Type")}</label>
                <select
                  required
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                >
                  <option value="national">{t("National")}</option>
                  <option value="company">{t("Company")}</option>
                  <option value="religious">{t("Religious")}</option>
                  <option value="optional">{t("Optional")}</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Start Date")}</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("End Date")}</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Notes")}</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("Optional notes")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {submitting ? t("Saving...") : editingHolidayId ? t("Save Changes") : t("Add Holiday")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
