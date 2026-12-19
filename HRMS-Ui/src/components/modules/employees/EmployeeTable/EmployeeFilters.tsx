"use client";

import Modal from "@/components/ui/Modal";
import { DepartmentInterface } from "@/types/department.types";
import { RoleInterface } from "@/types/role.types";
import { ShiftInterface } from "@/types/shift.types";
import { LuFilter, LuSearch } from "react-icons/lu";

interface EmployeeFiltersProps {
  t: (text: string) => string;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  handleSearchSubmit: (e: React.FormEvent) => void;
  openFilterModal: () => void;
  isFilterModalOpen: boolean;
  setIsFilterModalOpen: (open: boolean) => void;
  activeFilterCount: number;
  handleApplyFilters: (e: React.FormEvent) => void;
  clearFilterDraft: () => void;
  draftStatus: string;
  setDraftStatus: (value: string) => void;
  draftDept: string;
  setDraftDept: (value: string) => void;
  draftShift: string;
  setDraftShift: (value: string) => void;
  draftRole: string;
  setDraftRole: (value: string) => void;
  departments: DepartmentInterface[];
  shifts: ShiftInterface[];
  roles: RoleInterface[];
}

export default function EmployeeFilters({
  t,
  searchQuery,
  setSearchQuery,
  handleSearchSubmit,
  openFilterModal,
  isFilterModalOpen,
  setIsFilterModalOpen,
  activeFilterCount,
  handleApplyFilters,
  clearFilterDraft,
  draftStatus,
  setDraftStatus,
  draftDept,
  setDraftDept,
  draftShift,
  setDraftShift,
  draftRole,
  setDraftRole,
  departments,
  shifts,
  roles,
}: EmployeeFiltersProps) {
  return (
    <>
      {/* Filter Strip */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label={t("Search by name or email address...")}
            placeholder={t("Search by name or email address...")}
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4] focus:ring-1 focus:ring-[#0084f4]"
          />
        </form>

        <button
          type="button"
          onClick={openFilterModal}
          aria-label={t("Filter employees")}
          aria-haspopup="dialog"
          aria-expanded={isFilterModalOpen}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          <LuFilter aria-hidden="true" className="text-sm" />
          <span>{t("Filters")}</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-sky-100 px-1 text-[10px] font-semibold text-sky-700">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      <Modal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        title={t("Filter employees")}
        maxWidth="md"
      >
        <form onSubmit={handleApplyFilters} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1.5 block">{t("Status")}</span>
              <select
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#0084f4]"
              >
                <option value="all">{t("All Status")}</option>
                <option value="active">{t("Active")}</option>
                <option value="disabled">{t("Disabled")}</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1.5 block">{t("Department")}</span>
              <select
                value={draftDept}
                onChange={(e) => setDraftDept(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#0084f4]"
              >
                <option value="all">{t("All Departments")}</option>
                {departments.map((department) => (
                  <option
                    key={department.dept_id || department._id}
                    value={department.dept_id}
                  >
                    {department.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1.5 block">{t("Shift Schedule")}</span>
              <select
                value={draftShift}
                onChange={(e) => setDraftShift(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#0084f4]"
              >
                <option value="all">{t("All Shifts")}</option>
                <option value="unassigned">{t("No Shift")}</option>
                {shifts.map((shift) => (
                  <option key={shift._id} value={shift._id}>
                    {shift.shiftTitle}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1.5 block">{t("Role")}</span>
              <select
                value={draftRole}
                onChange={(e) => setDraftRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#0084f4]"
              >
                <option value="all">{t("All Roles")}</option>
                <option value="Admin">Admin</option>
                <option value="HR">HR</option>
                <option value="Employee">Employee</option>
                {roles
                  .filter(
                    (role) =>
                      role.status === "active" &&
                      !["Admin", "HR", "Employee"].includes(role.name),
                  )
                  .map((role) => (
                    <option key={role._id} value={role.name}>
                      {role.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={clearFilterDraft}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {t("Clear filters")}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0084f4] px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-600"
            >
              {t("Apply filters")}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
