"use client";

import { useCallback, useEffect, useState } from "react";
import departmentService from "@/services/department.service";
import employeeService from "@/services/employee.service";
import { shiftService } from "@/services/shift.service";
import { ShiftInterface } from "@/types/shift.types";
import { EmployeeRecord } from "@/types/employee.types";
import DataTable, { Column } from "@/components/ui/DataTable";
import SearchableSelect from "@/components/ui/SearchableSelect";
import Badge from "@/components/ui/Badge";
import Can from "@/components/guards/Can";
import { FaPlus, FaClock } from "react-icons/fa6";
import { useLanguage } from "@/context/LanguageContext";
import { useInfiniteData } from "@/hooks/useInfiniteData";

const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

interface ShiftTableProps {
  myShiftOnly?: boolean;
}

export default function ShiftTable({ myShiftOnly = false }: ShiftTableProps) {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [departmentLoadError, setDepartmentLoadError] = useState("");

  const fetchShifts = useCallback(async (page: number, limit: number) => {
    const response = await shiftService.getAll(page, limit);
    return response.data || [];
  }, []);
  const {
    data: shifts,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    reload: loadShifts,
    loadMore,
  } = useInfiniteData(fetchShifts);

  const columns: Column<ShiftInterface>[] = [
    {
      header: t("Shift Title"),
      accessorKey: "shiftTitle",
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
            <FaClock className="text-sm" />
          </div>
          <span className="font-semibold text-slate-900">{row.shiftTitle}</span>
        </div>
      ),
    },
    {
      header: t("Working Hours"),
      cell: (row) => (
        <span className="font-mono text-xs">
          {row.startAt} — {row.endAt}
        </span>
      ),
    },
    {
      header: t("Weekly Off-Day"),
      cell: (row) => <span className="font-medium text-amber-600">{t(DAYS[row.offDay] || "None")}</span>,
    },
    {
      header: t("Status"),
      accessorKey: "status",
      cell: (row) => <Badge status={row.status} />,
    },
    ...(!myShiftOnly
      ? [
          {
            header: t("Actions"),
            cell: (row: ShiftInterface) => (
              <div className="flex items-center gap-2">
                <Can permission="updateShift">
                  <button
                    type="button"
                    onClick={() => openEditShift(row)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    {t("Edit")}
                  </button>
                </Can>
                <Can permission="deleteShift">
                  <button
                    type="button"
                    onClick={() => handleDeleteShift(row._id)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border border-red-200 text-red-600 hover:bg-red-50"
                  >
                    {t("Delete")}
                  </button>
                </Can>
              </div>
            ),
          },
        ]
      : []),
  ];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [shiftTitle, setShiftTitle] = useState("");
  const [startAt, setStartAt] = useState("09:00");
  const [endAt, setEndAt] = useState("17:00");
  const [department, setDepartment] = useState("");
  const [offDay, setOffDay] = useState(5);
  const [departments, setDepartments] = useState<{ _id: string; name: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!myShiftOnly) {
      departmentService
        .getAll()
        .then((res) => {
          if (res.data) {
            setDepartments(res.data);
            if (res.data.length > 0 && !department) {
              setDepartment(res.data[0]._id);
            }
          }
        })
        .catch((error: unknown) => {
          setDepartmentLoadError(
            error instanceof Error ? error.message : "Unable to load departments for shift assignment."
          );
        });
    }
  }, [myShiftOnly]);

  const openEditShift = (shift: ShiftInterface) => {
    setEditingShiftId(shift._id);
    setShiftTitle(shift.shiftTitle);
    setStartAt(shift.startAt);
    setEndAt(shift.endAt);
    setOffDay(shift.offDay);
    setDepartment(
      typeof shift.department === "object" && shift.department !== null
        ? shift.department._id || ""
        : shift.department || ""
    );
    setFormError("");
    setIsModalOpen(true);
  };

  const handleDeleteShift = async (id: string) => {
    await shiftService.delete(id);
    await loadShifts();
  };

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      const payload = {
        shiftTitle: shiftTitle.trim(),
        startAt,
        endAt,
        department,
        offDay,
      };
      if (editingShiftId) {
        await shiftService.update(editingShiftId, payload);
      } else {
        await shiftService.create(payload);
      }
      setShiftTitle("");
      setEditingShiftId(null);
      setIsModalOpen(false);
      await loadShifts();
    } catch (error: unknown) {
      setFormError(
        error instanceof Error ? error.message : "Failed to save shift.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {myShiftOnly ? t("My Shift Schedule") : t("Shift Management")}
          </h2>
          <p className="text-xs text-slate-500">
            {myShiftOnly ? t("Your designated daily work hours and weekly rest day") : t("Configure organizational work hours and designated off-days")}
          </p>
        </div>

        {!myShiftOnly && (
          <Can permission="createShift">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
            >
              <FaPlus className="text-xs" />
              {t("Create Shift")}
            </button>
          </Can>
        )}
      </div>

      {loadError && <p role="alert" className="text-xs text-red-700">{t(loadError)}</p>}
      {departmentLoadError && <p role="alert" className="text-xs text-red-700">{t(departmentLoadError)}</p>}
      <DataTable
        columns={columns}
        data={shifts}
        isLoading={loading}
        emptyMessage={t("No shifts configured.")}
        hasMore={hasMore}
        isLoadingMore={loadingMore}
        loadMoreError={loadError}
        onLoadMore={loadMore}
        onRetryLoadMore={loadMore}
      />
      {!myShiftOnly && <ShiftAssignmentsSection shifts={shifts} />}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {editingShiftId ? t("Edit Shift") : t("Create Shift")}
            </h3>
            {formError && (
              <p role="alert" className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{t(formError)}</p>
            )}
            <form onSubmit={handleCreateShift} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Shift Title")}</label>
                <input
                  type="text"
                  required
                  value={shiftTitle}
                  onChange={(e) => setShiftTitle(e.target.value)}
                  placeholder={t("e.g. Morning Shift")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Start At")}</label>
                  <input
                    type="time"
                    required
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("End At")}</label>
                  <input
                    type="time"
                    required
                    value={endAt}
                    onChange={(e) => setEndAt(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Department")}</label>
                  <select
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    {departments.length === 0 ? (
                      <option value="">{t("No departments found")}</option>
                    ) : (
                      departments.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Off Day")}</label>
                  <select
                    required
                    value={offDay}
                    onChange={(e) => setOffDay(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    {[
                      { value: 1, label: "Monday" },
                      { value: 2, label: "Tuesday" },
                      { value: 3, label: "Wednesday" },
                      { value: 4, label: "Thursday" },
                      { value: 5, label: "Friday" },
                      { value: 6, label: "Saturday" },
                      { value: 7, label: "Sunday" },
                    ].map((day) => (
                      <option key={day.value} value={day.value}>
                        {t(day.label)} ({day.value})
                      </option>
                    ))}
                  </select>
                </div>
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
                  {submitting ? t("Creating...") : t("Create Shift")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function ShiftAssignmentsSection({ shifts }: { shifts: ShiftInterface[] }) {
  const { t } = useLanguage();
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);
  const [selectedShift, setSelectedShift] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadEmployees = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await employeeService.getAll();
      setEmployees(response.data || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load employees.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadEmployees);
  }, []);

  const openAssignment = (employee: EmployeeRecord) => {
    setError("");
    setSelectedEmployee(employee);
    setSelectedShift(employee.shift?._id || "");
    setIsAssignOpen(true);
  };

  const handleAssignShift = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedEmployee || !selectedShift) return;
    setSubmitting(true);
    setError("");
    try {
      await employeeService.update(selectedEmployee._id, { shiftId: selectedShift });
      setIsAssignOpen(false);
      await loadEmployees();
    } catch (updateError: unknown) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Failed to assign shift.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column<EmployeeRecord>[] = [
    {
      header: t("Employee"),
      cell: (row) => (
        <div>
          <span className="font-semibold text-slate-900">{row.name}</span>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      header: t("Current Shift"),
      cell: (row) => (
        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700">
          {row.shift?.shiftTitle || t("Unassigned")}
        </span>
      ),
    },
    {
      header: t("Working Hours"),
      cell: (row) =>
        row.shift?.startAt && row.shift?.endAt ? (
          <span className="font-mono text-xs text-slate-600">
            {row.shift.startAt} - {row.shift.endAt}
          </span>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        ),
    },
    {
      header: t("Actions"),
      cell: (row) => (
        <Can permission="updateEmployee">
          <button
            type="button"
            onClick={() => openAssignment(row)}
            className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            {t("Change Shift")}
          </button>
        </Can>
      ),
    },
  ];

  const activeShifts = shifts.filter((shift) => shift.status === "active");

  return (
    <div className="space-y-4 pt-6 border-t border-slate-200">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t("Work Shift Assignments")}</h3>
          <p className="text-xs text-slate-500">{t("Assign or change employee work shifts")}</p>
        </div>
        <Can permission="updateEmployee">
          <button
            type="button"
            onClick={() => {
              setError("");
              setSelectedEmployee(null);
              setSelectedShift("");
              setIsAssignOpen(true);
            }}
            disabled={employees.length === 0}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FaClock className="text-xs" />
            {t("Assign Shift")}
          </button>
        </Can>
      </div>

      {error && !isAssignOpen && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {t(error)}
        </p>
      )}
      <DataTable
        columns={columns}
        data={employees}
        isLoading={loading}
        emptyMessage={t("No employees found.")}
      />

      {isAssignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">{t("Assign Work Shift")}</h3>
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                {t(error)}
              </p>
            )}
            <form onSubmit={handleAssignShift} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{t("Employee")}</label>
                <SearchableSelect
                  required
                  value={selectedEmployee?._id || ""}
                  onChange={(employeeId) => {
                    const employee = employees.find((item) => item._id === employeeId);
                    setSelectedEmployee(employee || null);
                    setSelectedShift("");
                  }}
                  placeholder={t("Search employee")}
                  options={employees.map((employee) => ({
                    value: employee._id,
                    label: `${employee.name}${employee.email ? ` - ${employee.email}` : ""}`,
                    searchText: employee.email,
                  }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">{t("Shift")}</label>
                <SearchableSelect
                  required
                  value={selectedShift}
                  onChange={setSelectedShift}
                  placeholder={t("Search shift")}
                  disabled={!selectedEmployee}
                  options={[
                    ...activeShifts.map((shift) => ({
                      value: shift._id,
                      label: `${shift.shiftTitle} (${shift.startAt}-${shift.endAt})`,
                      searchText: `${shift.startAt} ${shift.endAt}`,
                    })),
                    { value: "unassigned", label: t("Unassigned") },
                  ]}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAssignOpen(false)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !selectedEmployee ||
                    !selectedShift ||
                    selectedShift === (selectedEmployee.shift?._id || "")
                  }
                  className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {submitting ? t("Saving...") : t("Save Shift")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
