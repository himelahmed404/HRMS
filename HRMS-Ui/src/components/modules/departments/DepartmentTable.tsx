"use client";

import { useCallback, useEffect, useState } from "react";
import { departmentService } from "@/services/department.service";
import employeeService from "@/services/employee.service";
import apiClient from "@/services/api.client";
import { ApiResponse } from "@/types/api.types";
import {
  DepartmentAssignInterface,
  DepartmentInterface,
} from "@/types/department.types";
import { EmployeeRecord } from "@/types/employee.types";
import DataTable, { Column } from "@/components/ui/DataTable";
import SearchableSelect from "@/components/ui/SearchableSelect";
import Badge from "@/components/ui/Badge";
import Can from "@/components/guards/Can";
import { FaPlus } from "react-icons/fa6";
import { useLanguage } from "@/context/LanguageContext";
import { useInfiniteData } from "@/hooks/useInfiniteData";

export default function DepartmentTable() {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const fetchDepartments = useCallback(async (page: number, limit: number) => {
    const response = await departmentService.getAll(page, limit);
    return response.data || [];
  }, []);
  const {
    data: departments,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    reload: loadData,
    loadMore,
  } = useInfiniteData(fetchDepartments);

  const columns: Column<DepartmentInterface>[] = [
    {
      header: t("Code"),
      accessorKey: "dept_id",
      cell: (row) => <span className="font-mono font-bold text-sky-600">{row.dept_id}</span>,
    },
    {
      header: t("Department Name"),
      accessorKey: "name",
      cell: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          {row.description && <p className="text-xs text-slate-500">{row.description}</p>}
        </div>
      ),
    },
    {
      header: t("Status"),
      accessorKey: "status",
      cell: (row) => <Badge status={row.status} />,
    },
    {
      header: t("Created Date"),
      cell: (row) => new Date(row.createdAt).toLocaleDateString(locale),
    },
    {
      header: t("Actions"),
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Can permission="updateDepartment">
            <button
              type="button"
              onClick={() => openEditDepartment(row)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              {t("Edit")}
            </button>
          </Can>
          <Can permission="deleteDepartment">
            <button
              type="button"
              onClick={() => handleDeleteDepartment(row._id)}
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
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [deptId, setDeptId] = useState("");
  const [deptName, setDeptName] = useState("");
  const [deptDesc, setDeptDesc] = useState("");
  const [deptStatus, setDeptStatus] = useState<"active" | "inactive" | "disabled">("active");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const openEditDepartment = (dept: DepartmentInterface) => {
    setEditingDeptId(dept._id);
    setDeptId(dept.dept_id || "");
    setDeptName(dept.name);
    setDeptDesc(dept.description || "");
    setDeptStatus((dept.status as "active" | "inactive" | "disabled") || "active");
    setFormError("");
    setIsModalOpen(true);
  };

  const handleDeleteDepartment = async (id: string) => {
    await departmentService.delete(id);
    await loadData();
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      const payload: {
        name: string;
        description: string;
        dept_id?: string;
        status: DepartmentInterface["status"];
      } = {
        name: deptName.trim(),
        description: deptDesc.trim(),
        status: deptStatus,
      };
      if (deptId.trim()) {
        payload.dept_id = deptId.trim().toUpperCase();
      }
      if (editingDeptId) {
        await departmentService.update(editingDeptId, payload);
      } else {
        await departmentService.create(payload);
      }
      setDeptId("");
      setDeptName("");
      setDeptDesc("");
      setDeptStatus("active");
      setEditingDeptId(null);
      setIsModalOpen(false);
      await loadData();
    } catch (error: unknown) {
      setFormError(
        error instanceof Error ? error.message : "Failed to save department.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t("Departments")}</h2>
          <p className="text-xs text-slate-500">{t("Manage company organizational units & divisions")}</p>
        </div>

        <Can permission="createDepartment">
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <FaPlus className="text-xs" />
            {t("Add Department")}
          </button>
        </Can>
      </div>

      {loadError && <p role="alert" className="text-xs text-red-700">{t(loadError)}</p>}
      <DataTable
        columns={columns}
        data={departments}
        isLoading={loading}
        emptyMessage={t("No departments found.")}
        hasMore={hasMore}
        isLoadingMore={loadingMore}
        loadMoreError={loadError}
        onLoadMore={loadMore}
        onRetryLoadMore={loadMore}
      />

      <DepartmentAssignmentsSection departments={departments} />

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {editingDeptId ? t("Edit Department") : t("Add Department")}
            </h3>
            {formError && (
              <p role="alert" className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{t(formError)}</p>
            )}
            <form onSubmit={handleCreateDepartment} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Dept ID")}</label>
                  <input
                    type="text"
                    value={deptId}
                    onChange={(e) => setDeptId(e.target.value)}
                    placeholder={t("e.g. ENG-01")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Status")}</label>
                  <select
                    value={deptStatus}
                    onChange={(e) =>
                      setDeptStatus(e.target.value as "active" | "inactive" | "disabled")
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="active">{t("Active")}</option>
                    <option value="inactive">{t("Inactive")}</option>
                    <option value="disabled">{t("Disabled")}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Department Name")}</label>
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder={t("e.g. Engineering")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Description")}</label>
                <textarea
                  rows={2}
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  placeholder={t("Optional description")}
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
                  {submitting ? t("Adding...") : t("Add Department")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function DepartmentAssignmentsSection({
  departments,
}: {
  departments: DepartmentInterface[];
}) {
  const { t } = useLanguage();
  const [assignments, setAssignments] = useState<DepartmentAssignInterface[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [editingAssignId, setEditingAssignId] = useState<string | null>(null);
  const [selectedDept, setSelectedDept] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadAssignments = async () => {
    setLoading(true);
    try {
      const [assignRes, empRes] = await Promise.all([
        apiClient.get<ApiResponse<DepartmentAssignInterface[]>>("/department-assign"),
        employeeService.getAll(),
      ]);
      setAssignments(assignRes.data || []);
      setEmployees(empRes.data || []);
      setError("");
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error ? loadError.message : "Unable to load department assignments."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadAssignments);
  }, [departments.length]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        dept_id: selectedDept,
        departmentId: selectedDept,
        userId: selectedUser,
      };
      if (editingAssignId) {
        await apiClient.put(`/department-assign/${editingAssignId}`, payload);
      } else {
        await apiClient.post("/department-assign", payload);
      }
      setEditingAssignId(null);
      setIsAssignOpen(false);
      await loadAssignments();
    } catch (error: unknown) {
      setError(
        error instanceof Error ? error.message : "Failed to assign department.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const assignColumns: Column<DepartmentAssignInterface>[] = [
    {
      header: t("Employee"),
      cell: (row) => {
        const employee = typeof row.user === "string" ? null : row.user;
        const name =
          typeof row.user === "string"
            ? row.user
            : employee?.name || employee?.email;
        return <span className="font-medium text-slate-900">{name || t("Employee")}</span>;
      },
    },
    {
      header: t("Department"),
      cell: (row) => {
        const department =
          typeof row.department === "string" ? null : row.department;
        const name =
          typeof row.department === "string"
            ? row.department
            : department?.name;
        return <span className="text-slate-700">{name || t("Department")}</span>;
      },
    },
    {
      header: t("Status"),
      cell: (row) => <Badge status={row.status || "active"} />,
    },
    {
      header: t("Actions"),
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Can permission="updateDepartment">
            <button
              type="button"
              onClick={() => {
                setEditingAssignId(row._id);
                setSelectedDept(
                  typeof row.department === "string"
                    ? row.department
                    : row.department._id || row.dept_id || "",
                );
                setSelectedUser(
                  typeof row.user === "string" ? row.user : row.user._id,
                );
                setError("");
                setIsAssignOpen(true);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              {t("Edit")}
            </button>
          </Can>
          <Can permission="updateDepartment">
            <button
              type="button"
              onClick={async () => {
                await apiClient.delete(`/department-assign/${row._id}`);
                await loadAssignments();
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-red-200 text-red-600 hover:bg-red-50"
            >
              {t("Remove")}
            </button>
          </Can>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 pt-6 border-t border-slate-200">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t("Department Assignments")}</h3>
          <p className="text-xs text-slate-500">{t("Assign employees to departments")}</p>
        </div>

        <Can permission="updateDepartment">
          <button
            type="button"
            onClick={() => {
              setEditingAssignId(null);
              setError("");
              setSelectedDept("");
              setSelectedUser("");
              setIsAssignOpen(true);
            }}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <FaPlus className="text-xs" />
            {t("Assign Department")}
          </button>
        </Can>
      </div>

      <DataTable
        columns={assignColumns}
        data={assignments}
        isLoading={loading}
        emptyMessage={t("No department assignments found.")}
      />
      {error && !isAssignOpen && <p role="alert" className="text-xs text-red-700">{t(error)}</p>}

      {isAssignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {editingAssignId ? t("Edit Department Assignment") : t("Assign Department to User")}
            </h3>
            {error && (
              <p role="alert" className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{t(error)}</p>
            )}
            <form onSubmit={handleAssign} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Employee")}</label>
                <SearchableSelect
                  required
                  value={selectedUser}
                  onChange={setSelectedUser}
                  placeholder={t("Search employee")}
                  options={employees.map((employee) => ({
                    value: employee._id,
                    label: employee.name || employee.email || employee._id,
                    searchText: employee.email,
                  }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Department")}</label>
                <SearchableSelect
                  required
                  value={selectedDept}
                  onChange={setSelectedDept}
                  placeholder={t("Search department")}
                  options={departments.map((department) => ({
                    value: department._id,
                    label: department.name,
                    searchText: department.description,
                  }))}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAssignOpen(false)}
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? "Assigning..." : "Assign Department"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
