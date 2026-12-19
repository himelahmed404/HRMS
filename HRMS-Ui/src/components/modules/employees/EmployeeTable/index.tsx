"use client";

import { useCallback, useEffect, useState } from "react";
import { employeeService } from "@/services/employee.service";
import apiClient from "@/services/api.client";
import reviewQueueService from "@/services/reviewQueue.service";
import { departmentService } from "@/services/department.service";
import { shiftService } from "@/services/shift.service";
import { roleService } from "@/services/role.service";
import {
  EmployeeActivityData,
  EmployeeRecord,
  CreateEmployeeInput,
} from "@/types/employee.types";
import { DepartmentInterface } from "@/types/department.types";
import { ShiftInterface } from "@/types/shift.types";
import { RoleInterface } from "@/types/role.types";
import DataTable from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Can from "@/components/guards/Can";
import { usePermissions } from "@/hooks/usePermissions";
import {
  LuUserPlus,
  LuCheck,
  LuRefreshCw,
  LuCopy,
} from "react-icons/lu";
import { useLanguage } from "@/context/LanguageContext";
import { useInfiniteData } from "@/hooks/useInfiniteData";
import { passwordMeetsPolicy } from "@/lib/passwordPolicy";

import { getEmployeeColumns } from "./EmployeeRow";
import EmployeeFilters from "./EmployeeFilters";
import EmployeeForm from "./EmployeeForm";
export default function EmployeeTable() {
  const { t, language } = useLanguage();
  const { hasPermission } = usePermissions();
  const canEditEmployee = hasPermission("updateEmployee");
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [departments, setDepartments] = useState<DepartmentInterface[]>([]);
  const [shifts, setShifts] = useState<ShiftInterface[]>([]);
  const [roles, setRoles] = useState<RoleInterface[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedDept, setSelectedDept] = useState("all");
  const [selectedShift, setSelectedShift] = useState("all");
  const [appliedSearchQuery, setAppliedSearchQuery] = useState("");
  const [draftRole, setDraftRole] = useState("all");
  const [draftStatus, setDraftStatus] = useState("all");
  const [draftDept, setDraftDept] = useState("all");
  const [draftShift, setDraftShift] = useState("all");
  const fetchEmployeePage = useCallback(async (page: number, limit: number) => {
    const response = await employeeService.getAll({
      page,
      limit,
      search: appliedSearchQuery || undefined,
      role: selectedRole !== "all" ? selectedRole : undefined,
      status: selectedStatus !== "all" ? selectedStatus : undefined,
      dept_id: selectedDept !== "all" ? selectedDept : undefined,
      shiftId: selectedShift !== "all" ? selectedShift : undefined,
    });
    return response.data || [];
  }, [appliedSearchQuery, selectedDept, selectedRole, selectedShift, selectedStatus]);
  const {
    data: employees,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    reload: loadEmployees,
    loadMore,
  } = useInfiniteData(fetchEmployeePage);

  // Modals
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);
  const [activityEmployee, setActivityEmployee] = useState<EmployeeRecord | null>(null);
  const [activityData, setActivityData] = useState<EmployeeActivityData | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [highlightedLeaveId, setHighlightedLeaveId] = useState<string | null>(null);
  const [activityActionMessage, setActivityActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [cancellingLeaveId, setCancellingLeaveId] = useState<string | null>(null);

  const loadActivityData = async (emp: EmployeeRecord) => {
    setActivityError("");
    setActivityLoading(true);
    try {
      const res = await apiClient.get<{ success: boolean; data: EmployeeActivityData }>(
        `/employees/${emp._id}/activity`,
      );
      setActivityData(res.data);
    } catch (error) {
      setActivityError(
        error instanceof Error ? error.message : "Failed to load employee activity.",
      );
    } finally {
      setActivityLoading(false);
    }
  };

  const openActivityModal = async (emp: EmployeeRecord) => {
    setActivityEmployee(emp);
    setActivityData(null);
    setActivityActionMessage(null);
    await loadActivityData(emp);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const employeeId = params.get("employeeId");
    if (!employeeId) return;

    const leaveId = params.get("leaveId");
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      if (leaveId) setHighlightedLeaveId(leaveId);
      return employeeService
        .getById(employeeId)
        .then((response) => {
          if (active && response.data) void openActivityModal(response.data);
        })
        .catch((error: unknown) => {
          if (active) {
            setActivityError(error instanceof Error ? error.message : "Unable to load employee profile.");
          }
        });
    });

    return () => {
      active = false;
    };
  }, []);

  const handleCancelApprovedLeave = async (
    leave: EmployeeActivityData["leaves"][number],
  ) => {
    const employee = activityEmployee;
    if (!employee) return;

    if (leave.startDate <= new Date().toISOString().slice(0, 10)) {
      setActivityActionMessage({
        type: "error",
        text: "Approved leave can only be cancelled before its start date.",
      });
      await loadActivityData(employee);
      return;
    }

    if (
      !window.confirm(
        `Cancel the approved leave for ${employee.name} from ${leave.startDate} to ${leave.endDate}?`,
      )
    ) return;

    setCancellingLeaveId(leave._id);
    setActivityActionMessage(null);
    try {
      await reviewQueueService.process("leave", leave._id, "cancelled");
      setActivityActionMessage({
        type: "success",
        text: "Approved leave cancelled and balance restored.",
      });
      await loadActivityData(employee);
    } catch (error) {
      setActivityActionMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to cancel approved leave.",
      });
    } finally {
      setCancellingLeaveId(null);
    }
  };

  // Password visibility & credential success popup
  const [showPassword, setShowPassword] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email: string;
    password: string;
    role: string;
    departmentName: string;
  } | null>(null);
  const [copiedCredentials, setCopiedCredentials] = useState(false);

  // Form state
  const [formData, setFormData] = useState<CreateEmployeeInput>({
    name: "",
    email: "",
    password: "",
    role: "Employee",
    dept_id: "",
    shiftId: "",
    status: "active",
  });
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const loadDependencies = async () => {
    try {
      const [deptRes, shiftRes, roleRes] = await Promise.all([
        departmentService.getAll(),
        shiftService.getAll(),
        roleService.getAll(),
      ]);
      setDepartments(deptRes?.data || []);
      setShifts(shiftRes?.data || []);
      setRoles(roleRes?.data || []);
    } catch (err) {
      console.error("Failed to load metadata dependencies:", err);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadDependencies);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => {
      const params = new URLSearchParams(window.location.search);
      const urlSearch = params.get("search");
      if (!urlSearch) return;
      setSearchQuery(urlSearch);
      setAppliedSearchQuery(urlSearch);
      params.delete("search");
      const remaining = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${remaining ? `?${remaining}` : ""}`,
      );
    });
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearchQuery(searchQuery);
  };

  const activeFilterCount = [
    selectedRole,
    selectedStatus,
    selectedDept,
    selectedShift,
  ].filter((value) => value !== "all").length;

  const openFilterModal = () => {
    setDraftRole(selectedRole);
    setDraftStatus(selectedStatus);
    setDraftDept(selectedDept);
    setDraftShift(selectedShift);
    setIsFilterModalOpen(true);
  };

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedRole(draftRole);
    setSelectedStatus(draftStatus);
    setSelectedDept(draftDept);
    setSelectedShift(draftShift);
    setIsFilterModalOpen(false);
  };

  const clearFilterDraft = () => {
    setDraftRole("all");
    setDraftStatus("all");
    setDraftDept("all");
    setDraftShift("all");
  };

  const generateRandomPassword = () => {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghjkmnpqrstuvwxyz";
    const numbers = "23456789";
    const symbols = "!@#$%&*";
    const randomIndex = (length: number) => {
      const value = new Uint32Array(1);
      crypto.getRandomValues(value);
      return value[0] % length;
    };
    let pass = "";
    pass += upper[randomIndex(upper.length)];
    pass += lower[randomIndex(lower.length)];
    pass += numbers[randomIndex(numbers.length)];
    pass += symbols[randomIndex(symbols.length)];
    const allChars = upper + lower + numbers + symbols;
    for (let i = 0; i < 12; i++) {
      pass += allChars[randomIndex(allChars.length)];
    }
    const characters = pass.split("");
    for (let index = characters.length - 1; index > 0; index--) {
      const swapIndex = randomIndex(index + 1);
      [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
    }
    pass = characters.join("");
    setFormData((prev) => ({ ...prev, password: pass }));
    setShowPassword(true);
  };

  const openAddModal = () => {
    setFormData({
      name: "",
      email: "",
      password: "",
      role: "Employee",
      dept_id: departments[0]?.dept_id || "",
      shiftId: shifts[0]?._id || "",
      status: "active",
    });
    setShowPassword(true);
    setFormError("");
    setIsAddModalOpen(true);
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim()) {
      setFormError("Name, email, and password are required.");
      return;
    }
    if (!passwordMeetsPolicy(formData.password)) {
      setFormError("Password must be 12-128 characters and include uppercase, lowercase, number, and symbol characters.");
      return;
    }

    setFormSubmitting(true);
    try {
      await employeeService.create(formData);
      const deptName =
        departments.find((d) => d.dept_id === formData.dept_id)?.name ||
        formData.dept_id ||
        "General";

      setIsAddModalOpen(false);
      setCreatedCredentials({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: formData.role || "Employee",
        departmentName: deptName,
      });

      showToast("Employee created and enrolled successfully!");
      loadEmployees();
    } catch (error: unknown) {
      setFormError(
        error instanceof Error ? error.message : "Failed to create employee.",
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  const openEditModal = (emp: EmployeeRecord) => {
    setSelectedEmployee(emp);
    setFormData({
      name: emp.name,
      email: emp.email,
      password: "",
      role: emp.role || "Employee",
      dept_id: emp.department?.dept_id || "",
      shiftId: emp.shift?._id || "",
      status: emp.status === "disabled" ? "disabled" : "active",
    });
    setFormError("");
    setIsEditModalOpen(true);
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee || !canEditEmployee) return;

    setFormSubmitting(true);
    try {
      await employeeService.update(selectedEmployee._id, {
        name: formData.name,
        role: formData.role,
        status: formData.status,
        dept_id: formData.dept_id || undefined,
        shiftId: formData.shiftId || undefined,
      });
      setIsEditModalOpen(false);
      showToast("Employee profile updated successfully!");
      loadEmployees();
    } catch (error: unknown) {
      setFormError(
        error instanceof Error ? error.message : "Failed to update employee.",
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  const openDeleteDialog = (emp: EmployeeRecord) => {
    setSelectedEmployee(emp);
    setIsConfirmDeleteOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedEmployee) return;
    try {
      await employeeService.delete(selectedEmployee._id);
      setIsConfirmDeleteOpen(false);
      showToast("Employee account deactivated.");
      loadEmployees();
    } catch (error: unknown) {
      alert(
        error instanceof Error ? error.message : "Failed to deactivate employee.",
      );
    }
  };

  const columns = getEmployeeColumns({
    t,
    locale,
    canEditEmployee,
    openActivityModal,
    openEditModal,
    openDeleteDialog,
  });

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2.5 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold animate-fade-in border border-slate-700">
          <LuCheck className="text-emerald-400 text-base" />
          <span>{t(toastMessage)}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            {t("Employee Directory")}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {t("Manage company users, system roles, department transfers, and work schedules.")}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => void loadEmployees()}
            className="p-2.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-2xs"
            title={t("Refresh Table")}
          >
            <LuRefreshCw className={`text-sm ${loading ? "animate-spin" : ""}`} />
          </button>

          <Can permission="createEmployee">
            <button
              onClick={openAddModal}
              className="flex items-center gap-2 bg-[#0084f4] hover:bg-sky-600 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
            >
              <LuUserPlus className="text-base" />
              <span>{t("Add Employee")}</span>
            </button>
          </Can>
        </div>
      </div>

      <EmployeeFilters
        t={t}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        handleSearchSubmit={handleSearchSubmit}
        openFilterModal={openFilterModal}
        isFilterModalOpen={isFilterModalOpen}
        setIsFilterModalOpen={setIsFilterModalOpen}
        activeFilterCount={activeFilterCount}
        handleApplyFilters={handleApplyFilters}
        clearFilterDraft={clearFilterDraft}
        draftStatus={draftStatus}
        setDraftStatus={setDraftStatus}
        draftDept={draftDept}
        setDraftDept={setDraftDept}
        draftShift={draftShift}
        setDraftShift={setDraftShift}
        draftRole={draftRole}
        setDraftRole={setDraftRole}
        departments={departments}
        shifts={shifts}
        roles={roles}
      />

      {/* Main Table */}
      {loadError && <p role="alert" className="text-xs text-red-700">{t(loadError)}</p>}
      <DataTable
        columns={columns}
        data={employees}
        isLoading={loading}
        emptyMessage={t("No employees found matching the selected criteria.")}
        hasMore={hasMore}
        isLoadingMore={loadingMore}
        loadMoreError={loadError}
        onLoadMore={loadMore}
        onRetryLoadMore={loadMore}
      />

      <EmployeeForm
        t={t}
        isAddModalOpen={isAddModalOpen}
        setIsAddModalOpen={setIsAddModalOpen}
        isEditModalOpen={isEditModalOpen}
        setIsEditModalOpen={setIsEditModalOpen}
        canEditEmployee={canEditEmployee}
        handleCreateEmployee={handleCreateEmployee}
        handleUpdateEmployee={handleUpdateEmployee}
        formError={formError}
        formSubmitting={formSubmitting}
        formData={formData}
        setFormData={setFormData}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        generateRandomPassword={generateRandomPassword}
        roles={roles}
        departments={departments}
        shifts={shifts}
      />

      {/* Credentials Created Card Modal */}
      <Modal
        isOpen={!!createdCredentials}
        onClose={() => setCreatedCredentials(null)}
        title={t("Employee Credentials Created")}
        maxWidth="md"
      >
        {createdCredentials && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
                <LuCheck />
              </div>
              <div>
                <p className="font-bold">{t("Account Enrolled Successfully")}</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  {t("Share these temporary credentials with the employee so they can log into their portal.")}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
              <div>
                <span className="text-slate-400 font-medium">{t("Portal URL:")}</span>
                <p className="font-mono text-slate-700 font-semibold select-all">
                  http://localhost:3000/login
                </p>
              </div>

              <div>
                <span className="text-slate-400 font-medium">{t("Full Name:")}</span>
                <p className="font-semibold text-slate-900">{createdCredentials.name}</p>
              </div>

              <div>
                <span className="text-slate-400 font-medium">{t("Login Email:")}</span>
                <p className="font-mono text-slate-900 font-semibold select-all">
                  {createdCredentials.email}
                </p>
              </div>

              <div>
                <span className="text-slate-400 font-medium">{t("Temporary Password:")}</span>
                <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-200 mt-0.5">
                  <span className="font-mono text-[#0084f4] font-bold tracking-wide select-all text-sm">
                    {createdCredentials.password}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(createdCredentials.password);
                      showToast("Password copied to clipboard!");
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 transition"
                    aria-label={t("Copy password only")}
                  >
                    <LuCopy className="text-sm" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                <span>{t("Role")}: <strong className="text-slate-700">{createdCredentials.role}</strong></span>
                <span>{t("Department")}: <strong className="text-slate-700">{createdCredentials.departmentName}</strong></span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  const text = `Welcome to EuITSols HRMS!\n\nPortal: http://localhost:3000/login\nEmail: ${createdCredentials.email}\nTemporary Password: ${createdCredentials.password}\nRole: ${createdCredentials.role}\nDepartment: ${createdCredentials.departmentName}\n\nPlease change your password after your first login under Profile Settings.`;
                  navigator.clipboard.writeText(text);
                  setCopiedCredentials(true);
                  setTimeout(() => setCopiedCredentials(false), 3000);
                  showToast("Full credentials copied to clipboard!");
                }}
                className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0084f4] hover:bg-sky-600 rounded-xl shadow-xs transition"
              >
                {copiedCredentials ? <LuCheck className="text-xs" /> : <LuCopy className="text-xs" />}
                <span>{copiedCredentials ? t("Copied All!") : t("Copy All Credentials")}</span>
              </button>

              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                {t("Done")}
              </button>
            </div>
          </div>
        )}
      </Modal>


      {/* Deactivate Confirm Dialog */}
      <ConfirmDialog
        isOpen={isConfirmDeleteOpen}
        onClose={() => setIsConfirmDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title={t("Deactivate Employee Account")}
        message={`${t("Are you sure you want to deactivate")} ${selectedEmployee?.name || t("this employee")}? ${t("Their active sessions and department assignments will be disabled.")}`}
        confirmText={t("Deactivate")}
        variant="danger"
      />
      {activityEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-5xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {t("Employee Profile & Activity")} —{" "}
                {activityData?.employee.name || activityEmployee.name || activityEmployee.email}
              </h3>
              <button
                type="button"
                onClick={() => setActivityEmployee(null)}
                className="px-3 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700"
              >
                {t("Close")}
              </button>
            </div>

            {activityActionMessage && (
              <p
                role={activityActionMessage.type === "error" ? "alert" : "status"}
                className={`rounded-lg p-3 text-sm ${
                  activityActionMessage.type === "success"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {t(activityActionMessage.text)}
              </p>
            )}

            {activityLoading ? (
              <p className="text-sm text-slate-500">{t("Loading employee profile and activity...")}</p>
            ) : activityError ? (
              <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                {t(activityError)}
              </p>
            ) : activityData ? (
              <div className="space-y-5 text-xs">
                <section className="rounded-xl border border-slate-200 p-4">
                  <h4 className="mb-3 font-semibold text-slate-900">{t("Employee Profile")}</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: "Name", value: activityData.employee.name },
                      { label: "Email", value: activityData.employee.email },
                      { label: "Employee ID", value: activityData.employee._id },
                      { label: "Role", value: activityData.employee.role },
                      {
                        label: "Status",
                        value: activityData.employee.status,
                      },
                      {
                        label: "Department",
                        value:
                          activityData.employee.department?.name ||
                          activityData.employee.department?.dept_id ||
                          "Not assigned",
                      },
                      {
                        label: "Shift",
                        value: activityData.employee.shift?.shiftTitle || "Not assigned",
                      },
                      {
                        label: "Shift Hours",
                        value: activityData.employee.shift
                          ? `${activityData.employee.shift.startAt || "—"} - ${activityData.employee.shift.endAt || "—"}`
                          : "—",
                      },
                      {
                        label: "Joined",
                        value: activityData.employee.createdAt
                          ? new Date(activityData.employee.createdAt).toLocaleDateString()
                          : "—",
                      },
                      {
                        label: "Last Updated",
                        value: activityData.employee.updatedAt
                          ? new Date(activityData.employee.updatedAt).toLocaleDateString()
                          : "—",
                      },
                    ].map((field) => (
                      <div key={field.label} className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase text-slate-400">
                          {t(field.label)}
                        </p>
                        <p className="mt-1 break-words font-medium text-slate-800">
                          {field.value || "—"}
                        </p>
                      </div>
                    ))}
                  </div>
                  {!!activityData.employee.departmentHistory?.length && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <h5 className="mb-2 text-[10px] font-semibold uppercase text-slate-400">
                        {t("Department History")}
                      </h5>
                      <div className="flex flex-wrap gap-2">
                        {activityData.employee.departmentHistory.map((assignment, index) => {
                          const department =
                            typeof assignment.department === "string"
                              ? assignment.department
                              : assignment.department?.name || assignment.dept_id || "Department";
                          return (
                            <span
                              key={assignment._id || `${assignment.dept_id}-${index}`}
                              className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] text-slate-600"
                            >
                              {department} · {assignment.status || "assigned"}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>

                <section>
                  <h4 className="mb-3 font-semibold text-slate-900">{t("All-time Statistics")}</h4>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {[
                      {
                        label: "Attendance Days",
                        value: activityData.stats.attendance.totalDays,
                        detail: `${activityData.stats.attendance.presentDays} present`,
                      },
                      {
                        label: "Absences",
                        value: activityData.stats.attendance.absentDays,
                        detail: "All recorded absences",
                      },
                      {
                        label: "Late / Half Day",
                        value: `${activityData.stats.attendance.lateDays} / ${activityData.stats.attendance.halfDays}`,
                        detail: "Days",
                      },
                      {
                        label: "Under / On Target",
                        value: `${activityData.stats.attendance.undertimeDays} / ${activityData.stats.attendance.onTargetDays}`,
                        detail: "Days",
                      },
                      {
                        label: "Overtime Days",
                        value: activityData.stats.attendance.overtimeDays,
                        detail: "All recorded overtime",
                      },
                      {
                        label: "Hours Worked",
                        value: (activityData.stats.attendance.totalWorkedMinutes / 60).toFixed(1),
                        detail: "Recorded total",
                      },
                      {
                        label: "Leave Requests",
                        value: activityData.stats.leaves.totalRequests,
                        detail: `${activityData.stats.leaves.approved} approved · ${activityData.stats.leaves.pending} pending`,
                      },
                      {
                        label: "Requested Leave Days",
                        value: activityData.stats.leaves.requestedDays,
                        detail: "All leave requests",
                      },
                      {
                        label: "Approved Leave Days",
                        value: activityData.stats.leaves.approvedDays,
                        detail: "Working days",
                      },
                      {
                        label: "Leave Balance",
                        value: activityData.stats.leaves.balance?.entries
                          .map((entry) =>
                            entry.remaining === null
                              ? `${entry.name}: unlimited`
                              : `${entry.name}: ${entry.remaining}/${entry.total} days`,
                          )
                          .join(" · ") || "Not set",
                        detail: "Current leave policy balances",
                      },
                      {
                        label: "Tasks",
                        value: activityData.stats.tasks.total,
                        detail: `${activityData.stats.tasks.completed} complete · ${activityData.stats.tasks.open} open`,
                      },
                      {
                        label: "Task Completion",
                        value: `${activityData.stats.tasks.completionRate}%`,
                        detail: "Completed tasks",
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                      >
                        <p className="text-[10px] font-semibold uppercase text-slate-500">
                          {t(stat.label)}
                        </p>
                        <p className="mt-1 text-lg font-bold text-slate-900">{stat.value}</p>
                        <p className="mt-1 text-[10px] text-slate-500">{t(stat.detail)}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <section>
                    <h4 className="mb-2 font-semibold text-slate-900">
                      {t("Recent Attendance")} ({activityData.stats.attendance.totalDays} {t("total")})
                    </h4>
                    {activityData.attendance.length ? (
                      <div className="space-y-1">
                        {activityData.attendance.map((record) => (
                          <div
                            key={record._id}
                            className="flex justify-between gap-3 rounded-lg bg-slate-50 p-2"
                          >
                            <span>                            {new Date(`${record.date}T00:00:00`).toLocaleDateString(locale)}</span>
                            <span className="capitalize text-right">
                              {t(record.status.replaceAll("_", " "))} ·{" "}
                              {((record.effectiveWorkedMinutes || 0) / 60).toFixed(1)} hrs
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-500">{t("No attendance records.")}</p>
                    )}
                  </section>

                  <section>
                    <h4 className="mb-2 font-semibold text-slate-900">
                      {t("Recent & Upcoming Leave Requests")} (
                      {activityData.stats.leaves.totalRequests} {t("total")})
                    </h4>
                    {activityData.leaves.length ? (
                      <div className="space-y-1">
                        {activityData.leaves.map((leave) => (
                          <div
                            key={leave._id}
                            className={`flex justify-between gap-3 rounded-lg p-2 ${
                              leave._id === highlightedLeaveId
                                ? "border border-sky-300 bg-sky-50"
                                : "bg-slate-50"
                            }`}
                          >
                            <span>
                              {t(leave.leaveType)} · {new Date(`${leave.startDate}T00:00:00`).toLocaleDateString(locale)} – {new Date(`${leave.endDate}T00:00:00`).toLocaleDateString(locale)}
                              <span className="block text-slate-500">{leave.reason}</span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block font-semibold uppercase">{t(leave.status)}</span>
                              <span className="text-slate-500">
                                {new Intl.NumberFormat(locale).format(leave.workingDays)} {t("days")}
                              </span>
                              {leave.status === "APPROVED" &&
                                leave.startDate > new Date().toISOString().slice(0, 10) && (
                                  <button
                                    type="button"
                                    disabled={cancellingLeaveId !== null}
                                    onClick={() => void handleCancelApprovedLeave(leave)}
                                    className="mt-1 block rounded-md border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                  >
                                    {cancellingLeaveId === leave._id
                                      ? t("Cancelling...")
                                      : t("Cancel leave")}
                                  </button>
                                )}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-500">{t("No leave requests.")}</p>
                    )}
                  </section>

                  <section>
                    <h4 className="mb-2 font-semibold text-red-600">
                      {t("Recent Absences")} ({activityData.stats.attendance.absentDays} {t("total")})
                    </h4>
                    {activityData.absences.length ? (
                      <div className="space-y-1">
                        {activityData.absences.map((absence) => (
                          <div
                            key={absence._id}
                            className="flex justify-between rounded-lg bg-red-500/10 p-2 text-red-600"
                          >
                            <span>{absence.date}</span>
                            <span>{t("Absent")}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-500">{t("No absences recorded.")}</p>
                    )}
                  </section>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">{t("Employee activity is unavailable.")}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
