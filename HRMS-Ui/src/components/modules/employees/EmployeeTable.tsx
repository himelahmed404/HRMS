"use client";

import { useEffect, useState, useMemo } from "react";
import { employeeService } from "@/services/employee.service";
import { departmentService } from "@/services/department.service";
import { shiftService } from "@/services/shift.service";
import { roleService } from "@/services/role.service";
import { EmployeeRecord, CreateEmployeeInput } from "@/types/employee.types";
import { DepartmentInterface } from "@/types/department.types";
import { ShiftInterface } from "@/types/shift.types";
import { RoleInterface } from "@/types/role.types";
import DataTable, { Column } from "@/components/common/DataTable";
import Badge from "@/components/common/Badge";
import Modal from "@/components/common/Modal";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import Can from "@/components/guards/Can";
import {
  LuUserPlus,
  LuSearch,
  LuBuilding2,
  LuClock,
  LuShieldCheck,
  LuPenLine,
  LuTrash2,
  LuUser,
  LuCheck,
  LuRefreshCw,
  LuEye,
  LuEyeOff,
  LuCopy,
  LuSparkles,
} from "react-icons/lu";

export default function EmployeeTable() {
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [departments, setDepartments] = useState<DepartmentInterface[]>([]);
  const [shifts, setShifts] = useState<ShiftInterface[]>([]);
  const [roles, setRoles] = useState<RoleInterface[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedDept, setSelectedDept] = useState("all");

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);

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

  const loadEmployees = async () => {
    setLoading(true);
    try {
      const res = await employeeService.getAll({
        search: searchQuery || undefined,
        role: selectedRole !== "all" ? selectedRole : undefined,
        status: selectedStatus !== "all" ? selectedStatus : undefined,
        dept_id: selectedDept !== "all" ? selectedDept : undefined,
      });
      setEmployees(res?.data || []);
    } catch {
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDependencies();
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [selectedRole, selectedStatus, selectedDept]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadEmployees();
  };

  const generateRandomPassword = () => {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghjkmnpqrstuvwxyz";
    const numbers = "23456789";
    const symbols = "!@#$%&*";
    let pass = "";
    pass += upper[Math.floor(Math.random() * upper.length)];
    pass += lower[Math.floor(Math.random() * lower.length)];
    pass += numbers[Math.floor(Math.random() * numbers.length)];
    pass += symbols[Math.floor(Math.random() * symbols.length)];
    const allChars = upper + lower + numbers + symbols;
    for (let i = 0; i < 6; i++) {
      pass += allChars[Math.floor(Math.random() * allChars.length)];
    }
    pass = pass.split("").sort(() => 0.5 - Math.random()).join("");
    setFormData((prev) => ({ ...prev, password: pass }));
    setShowPassword(true);
  };

  const openAddModal = () => {
    const defaultPassword = "Password123!";
    setFormData({
      name: "",
      email: "",
      password: defaultPassword,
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
    if (formData.password.length < 8) {
      setFormError("Password must be at least 8 characters long.");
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
    } catch (err: any) {
      setFormError(err.message || "Failed to create employee.");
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
      status: (emp.status as any) || "active",
    });
    setFormError("");
    setIsEditModalOpen(true);
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;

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
    } catch (err: any) {
      setFormError(err.message || "Failed to update employee.");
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
    } catch (err: any) {
      alert(err.message || "Failed to deactivate employee.");
    }
  };

  const columns: Column<EmployeeRecord>[] = [
    {
      header: "Employee",
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0084f4] flex items-center justify-center font-bold text-sm border border-slate-200">
            {row.name ? row.name.charAt(0).toUpperCase() : <LuUser />}
          </div>
          <div>
            <p className="font-semibold text-slate-900 text-sm leading-tight">
              {row.name || "Employee"}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      header: "Role",
      accessorKey: "role",
      cell: (row) => {
        const role = row.role || "Employee";
        let color = "bg-slate-50 text-slate-700 border-slate-200";
        if (role === "Admin") color = "bg-purple-50 text-purple-700 border-purple-200";
        if (role === "HR") color = "bg-indigo-50 text-indigo-700 border-indigo-200";
        if (role === "Employee") color = "bg-sky-50 text-sky-700 border-sky-200";

        return (
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${color}`}>
            <LuShieldCheck className="text-[11px]" />
            {role}
          </span>
        );
      },
    },
    {
      header: "Department",
      cell: (row) => {
        const dept = row.department;
        if (!dept) {
          return <span className="text-xs text-slate-400 italic">Unassigned</span>;
        }
        return (
          <div className="flex items-center gap-1.5 text-xs text-slate-700">
            <LuBuilding2 className="text-slate-400 text-xs shrink-0" />
            <span className="font-medium">{dept.name}</span>
            {dept.dept_id && (
              <span className="text-[10px] bg-slate-100 text-slate-500 px-1 rounded border border-slate-200">
                {dept.dept_id}
              </span>
            )}
          </div>
        );
      },
    },
    {
      header: "Shift Schedule",
      cell: (row) => {
        const shift = row.shift;
        if (!shift) {
          return <span className="text-xs text-slate-400 italic">Default</span>;
        }
        return (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <LuClock className="text-slate-400 text-xs" />
            <span>{shift.shiftTitle || "Standard"}</span>
            <span className="text-[10px] text-slate-400">
              ({shift.startAt} - {shift.endAt})
            </span>
          </div>
        );
      },
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: (row) => <Badge status={row.status || "active"} />,
    },
    {
      header: "Joined Date",
      cell: (row) => (
        <span className="text-xs text-slate-500">
          {row.createdAt ? new Date(row.createdAt).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      header: "Actions",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => openEditModal(row)}
            className="p-1.5 text-slate-500 hover:text-[#0084f4] hover:bg-sky-50 rounded-lg transition"
            title="Edit Employee"
          >
            <LuPenLine className="text-sm" />
          </button>
          <Can permission="deleteEmployee">
            <button
              onClick={() => openDeleteDialog(row)}
              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
              title="Deactivate Account"
            >
              <LuTrash2 className="text-sm" />
            </button>
          </Can>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2.5 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold animate-fade-in border border-slate-700">
          <LuCheck className="text-emerald-400 text-base" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Employee Directory
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage company users, system roles, department transfers, and work schedules.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadEmployees}
            className="p-2.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-2xs"
            title="Refresh Table"
          >
            <LuRefreshCw className={`text-sm ${loading ? "animate-spin" : ""}`} />
          </button>

          <Can permission="createEmployee">
            <button
              onClick={openAddModal}
              className="flex items-center gap-2 bg-[#0084f4] hover:bg-sky-600 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
            >
              <LuUserPlus className="text-base" />
              <span>Add Employee</span>
            </button>
          </Can>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or email address..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4] focus:ring-1 focus:ring-[#0084f4]"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Department Filter */}
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#0084f4]"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.dept_id || d._id} value={d.dept_id}>
                {d.name}
              </option>
            ))}
          </select>

          {/* Role Filter */}
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#0084f4]"
          >
            <option value="all">All Roles</option>
            <option value="Admin">Admin</option>
            <option value="HR">HR</option>
            <option value="Employee">Employee</option>
            {roles
              .filter((r) => !["Admin", "HR", "Employee"].includes(r.name))
              .map((r) => (
                <option key={r._id} value={r.name}>
                  {r.name}
                </option>
              ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs py-2 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-[#0084f4]"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <DataTable
        columns={columns}
        data={employees}
        isLoading={loading}
        emptyMessage="No employees found matching the selected criteria."
      />

      {/* Quick Add Employee Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Quick Onboarding: Add New Employee"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateEmployee} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Alex Mercer"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Work Email *
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="alex.mercer@company.com"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                Temporary Password * (Min. 8 characters)
              </label>
              <button
                type="button"
                onClick={generateRandomPassword}
                className="text-[11px] font-semibold text-[#0084f4] hover:text-sky-700 flex items-center gap-1 transition"
                title="Generate secure random password"
              >
                <LuSparkles className="text-xs" />
                <span>Auto-Generate</span>
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="••••••••"
                className="w-full text-xs pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0084f4] font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <LuEyeOff className="text-sm" /> : <LuEye className="text-sm" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              You will be able to review and copy these credentials immediately after saving.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                System Role
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="Employee">Employee (Standard Portal)</option>
                <option value="HR">HR (Operational Admin)</option>
                <option value="Admin">Admin (Super Admin)</option>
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
                Initial Department
              </label>
              <select
                value={formData.dept_id}
                onChange={(e) => setFormData({ ...formData, dept_id: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="">Select Department...</option>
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
                Assigned Shift Schedule
              </label>
              <select
                value={formData.shiftId}
                onChange={(e) => setFormData({ ...formData, shiftId: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="">Select Shift Schedule...</option>
                {shifts.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.shiftTitle} ({s.startAt} - {s.endAt})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Account Status
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value as any })
                }
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="active">Active (Can log in)</option>
                <option value="disabled">Disabled (Suspended)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={formSubmitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0084f4] hover:bg-sky-600 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              {formSubmitting ? "Creating..." : "Save Employee"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Credentials Created Card Modal */}
      <Modal
        isOpen={!!createdCredentials}
        onClose={() => setCreatedCredentials(null)}
        title="Employee Credentials Created"
        maxWidth="md"
      >
        {createdCredentials && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
                <LuCheck />
              </div>
              <div>
                <p className="font-bold">Account Enrolled Successfully</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  Share these temporary credentials with the employee so they can log into their portal.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
              <div>
                <span className="text-slate-400 font-medium">Portal URL:</span>
                <p className="font-mono text-slate-700 font-semibold select-all">
                  http://localhost:3000/login
                </p>
              </div>

              <div>
                <span className="text-slate-400 font-medium">Full Name:</span>
                <p className="font-semibold text-slate-900">{createdCredentials.name}</p>
              </div>

              <div>
                <span className="text-slate-400 font-medium">Login Email:</span>
                <p className="font-mono text-slate-900 font-semibold select-all">
                  {createdCredentials.email}
                </p>
              </div>

              <div>
                <span className="text-slate-400 font-medium">Temporary Password:</span>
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
                    title="Copy password only"
                  >
                    <LuCopy className="text-sm" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                <span>Role: <strong className="text-slate-700">{createdCredentials.role}</strong></span>
                <span>Dept: <strong className="text-slate-700">{createdCredentials.departmentName}</strong></span>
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
                <span>{copiedCredentials ? "Copied All!" : "Copy All Credentials"}</span>
              </button>

              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Employee Information"
        maxWidth="lg"
      >
        <form onSubmit={handleUpdateEmployee} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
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
                System Role
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="Employee">Employee</option>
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
                Department (Transfer)
              </label>
              <select
                value={formData.dept_id}
                onChange={(e) => setFormData({ ...formData, dept_id: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="">No Department</option>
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
                Shift Schedule
              </label>
              <select
                value={formData.shiftId}
                onChange={(e) => setFormData({ ...formData, shiftId: e.target.value })}
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="">No Shift</option>
                {shifts.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.shiftTitle} ({s.startAt} - {s.endAt})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Account Status
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value as any })
                }
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0084f4]"
              >
                <option value="active">Active</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={formSubmitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0084f4] hover:bg-sky-600 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              {formSubmitting ? "Updating..." : "Update Employee"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Deactivate Confirm Dialog */}
      <ConfirmDialog
        isOpen={isConfirmDeleteOpen}
        onClose={() => setIsConfirmDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Deactivate Employee Account"
        message={`Are you sure you want to deactivate ${selectedEmployee?.name || "this employee"}? Their active sessions and department assignments will be disabled.`}
        confirmText="Deactivate"
        variant="danger"
      />
    </div>
  );
}
