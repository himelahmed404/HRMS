"use client";

import Modal from "@/components/ui/Modal";
import { CreateEmployeeInput } from "@/types/employee.types";
import { DepartmentInterface } from "@/types/department.types";
import { RoleInterface } from "@/types/role.types";
import { ShiftInterface } from "@/types/shift.types";
import { PASSWORD_PATTERN } from "@/lib/passwordPolicy";
import { LuEye, LuEyeOff, LuSparkles } from "react-icons/lu";

interface EmployeeFormProps {
  t: (text: string) => string;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
  isEditModalOpen: boolean;
  setIsEditModalOpen: (open: boolean) => void;
  canEditEmployee: boolean;
  handleCreateEmployee: (e: React.FormEvent) => void;
  handleUpdateEmployee: (e: React.FormEvent) => void;
  formError: string;
  formSubmitting: boolean;
  formData: CreateEmployeeInput;
  setFormData: React.Dispatch<React.SetStateAction<CreateEmployeeInput>>;
  showPassword: boolean;
  setShowPassword: (show: boolean) => void;
  generateRandomPassword: () => void;
  roles: RoleInterface[];
  departments: DepartmentInterface[];
  shifts: ShiftInterface[];
}

export default function EmployeeForm({
  t,
  isAddModalOpen,
  setIsAddModalOpen,
  isEditModalOpen,
  setIsEditModalOpen,
  canEditEmployee,
  handleCreateEmployee,
  handleUpdateEmployee,
  formError,
  formSubmitting,
  formData,
  setFormData,
  showPassword,
  setShowPassword,
  generateRandomPassword,
  roles,
  departments,
  shifts,
}: EmployeeFormProps) {
  return (
    <>
      {/* Quick Add Employee Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={t("Quick Onboarding: Add New Employee")}
        maxWidth="lg"
      >
        <form onSubmit={handleCreateEmployee} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {t(formError)}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("Full Name")} *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder={t("e.g. Alex Mercer")}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("Work Email")} *
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder={t("name@company.com")}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                {t("Temporary Password")} * ({t("12-128 characters with mixed character types")})
              </label>
              <button
                type="button"
                onClick={generateRandomPassword}
                className="text-[11px] font-semibold text-[#0084f4] hover:text-sky-700 flex items-center gap-1 transition"
                title={t("Generate secure random password")}
              >
                <LuSparkles className="text-xs" />
                <span>{t("Auto-Generate")}</span>
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={12}
                maxLength={128}
                pattern={PASSWORD_PATTERN}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="••••••••"
                className="w-full text-xs pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4] font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                title=                {showPassword ? t("Hide password") : t("Show password")}
              >
                {showPassword ? <LuEyeOff className="text-sm" /> : <LuEye className="text-sm" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {t("You will be able to review and copy these credentials immediately after saving.")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("System Role")}
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="Employee">{t("Employee")} ({t("Standard Portal")})</option>
                <option value="HR">HR ({t("Operational Admin")})</option>
                <option value="Admin">Admin ({t("Super Admin")})</option>
                {roles
                  .filter(
                    (r) =>
                      (r.status === "active" || r.name === formData.role) &&
                      !["Admin", "HR", "Employee"].includes(r.name),
                  )
                  .map((r) => (
                    <option key={r._id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("Initial Department")}
              </label>
              <select
                value={formData.dept_id}
                onChange={(e) => setFormData({ ...formData, dept_id: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="">{t("Select Department...")}</option>
                {departments.map((d) => (
                  <option key={d.dept_id || d._id} value={d.dept_id}>
                    {d.name} ({d.dept_id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("Assigned Shift Schedule")}
              </label>
              <select
                value={formData.shiftId}
                onChange={(e) => setFormData({ ...formData, shiftId: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="">{t("Select Shift Schedule...")}</option>
                {shifts.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.shiftTitle} ({s.startAt} - {s.endAt})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("Account Status")}
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    status: e.target.value as CreateEmployeeInput["status"],
                  })
                }
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="active">{t("Active")} ({t("Can log in")})</option>
                <option value="disabled">{t("Disabled")} ({t("Suspended")})</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              {t("Cancel")}
            </button>
            <button
              type="submit"
              disabled={formSubmitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0084f4] hover:bg-sky-600 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              {formSubmitting ? t("Creating...") : t("Save Employee")}
            </button>
          </div>
        </form>
      </Modal>
      {/* Edit Employee Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={t("Edit Employee Information")}
        maxWidth="lg"
      >
        <div className="space-y-6">
        {canEditEmployee && (
        <form onSubmit={handleUpdateEmployee} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {t(formError)}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t("Full Name")}
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("System Role")}
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="Employee">{t("Employee")}</option>
                <option value="HR">HR</option>
                <option value="Admin">Admin</option>
                {roles
                  .filter((r) => !["Admin", "HR", "Employee"].includes(r.name))
                  .map((r) => (
                    <option key={r._id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("Department (Transfer)")}
              </label>
              <select
                value={formData.dept_id}
                onChange={(e) => setFormData({ ...formData, dept_id: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="">{t("No Department")}</option>
                {departments.map((d) => (
                  <option key={d.dept_id || d._id} value={d.dept_id}>
                    {d.name} ({d.dept_id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("Shift Schedule")}
              </label>
              <select
                value={formData.shiftId}
                onChange={(e) => setFormData({ ...formData, shiftId: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="">{t("No Shift")}</option>
                {shifts.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.shiftTitle} ({s.startAt} - {s.endAt})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t("Account Status")}
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    status: e.target.value as CreateEmployeeInput["status"],
                  })
                }
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="active">{t("Active")}</option>
                <option value="disabled">{t("Disabled")}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              {t("Cancel")}
            </button>
            <button
              type="submit"
              disabled={formSubmitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0084f4] hover:bg-sky-600 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              {formSubmitting ? t("Updating...") : t("Update Employee")}
            </button>
          </div>
        </form>
        )}

        </div>
      </Modal>
    </>
  );
}
