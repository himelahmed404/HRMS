"use client";

import { useCallback, useEffect, useState } from "react";
import { roleService } from "@/services/role.service";
import employeeService from "@/services/employee.service";
import { RoleInterface } from "@/types/role.types";
import { EmployeeRecord } from "@/types/employee.types";
import DataTable, { Column } from "@/components/ui/DataTable";
import SearchableSelect from "@/components/ui/SearchableSelect";
import Badge from "@/components/ui/Badge";
import Can from "@/components/guards/Can";
import { useAuth } from "@/hooks/useAuth";
import { FaPlus, FaKey } from "react-icons/fa6";
import { useLanguage } from "@/context/LanguageContext";
import { PermissionKey } from "@/types/role.types";
import { useInfiniteData } from "@/hooks/useInfiniteData";

const SYSTEM_ROLES = new Set(["Admin", "HR", "Employee"]);

export default function RoleTable() {
  const { t, language } = useLanguage();
  const { refresh, role: currentRole } = useAuth();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [permissionGroups, setPermissionGroups] = useState<Record<string, PermissionKey[]>>({});
  const [permissionKeys, setPermissionKeys] = useState<PermissionKey[]>([]);
  const [requiredAdminPermissions, setRequiredAdminPermissions] = useState<PermissionKey[]>([]);
  const [loadError, setLoadError] = useState("");

  const fetchRoles = useCallback(async (page: number, limit: number) => {
    const response = await roleService.getAll(page, limit);
    return response.data || [];
  }, []);
  const {
    data: roles,
    loading,
    loadingMore,
    hasMore,
    error: rolesLoadError,
    reload: reloadRoles,
    loadMore,
  } = useInfiniteData(fetchRoles);

  const loadRolePermissions = async () => {
    setLoadError("");
    try {
      const permissionsResponse = await roleService.getPermissions();
      setPermissionGroups(permissionsResponse.data?.groups || {});
      setPermissionKeys(permissionsResponse.data?.permissions || []);
      setRequiredAdminPermissions(
        permissionsResponse.data?.requiredAdminPermissions || [],
      );
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load roles.");
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadRolePermissions);
  }, []);

  const columns: Column<RoleInterface>[] = [
    {
      header: t("Role Name"),
      accessorKey: "name",
      cell: (row) => (
        <div>
          <span className="font-semibold text-slate-900 flex items-center gap-2">
            <FaKey className="text-amber-500 text-xs" />
            {row.name}
          </span>
          {row.description && <p className="text-xs text-slate-500">{row.description}</p>}
        </div>
      ),
    },
    {
      header: t("Active Permissions"),
      cell: (row) => {
        const count = permissionKeys.filter((permission) =>
          Boolean(row.permissions?.[permission]),
        ).length;
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
            {new Intl.NumberFormat(locale).format(count)} /{" "}
            {new Intl.NumberFormat(locale).format(permissionKeys.length)} {t("permissions")}
          </span>
        );
      },
    },
    {
      header: t("Status"),
      accessorKey: "status",
      cell: (row) => <Badge status={row.status || "active"} />,
    },
    {
      header: t("Created Date"),
      cell: (row) => new Date(row.createdAt).toLocaleDateString(locale),
    },
    {
      header: t("Actions"),
      cell: (row) =>
        (
          <div className="flex items-center gap-2">
            <Can permission="updateRole">
              <button
                type="button"
                onClick={() => openEditModal(row)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                {t("Edit")}
              </button>
            </Can>
            {!SYSTEM_ROLES.has(row.name) && (
            <Can permission="deleteRole">
              <button
                type="button"
                onClick={() => handleDeleteRole(row._id)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium border border-red-200 text-red-600 hover:bg-red-50"
              >
                {t("Delete")}
              </button>
            </Can>
            )}
          </div>
        ),
    },
  ];

  const [editingRole, setEditingRole] = useState<RoleInterface | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState<"active" | "inactive" | "disabled">("active");
  const [editPermissions, setEditPermissions] = useState<Record<string, boolean>>({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  const openEditModal = (role: RoleInterface) => {
    setEditError("");
    setEditingRole(role);
    setEditName(role.name);
    setEditDescription(role.description || "");
    setEditStatus((role.status as "active" | "inactive" | "disabled") || "active");
    setEditPermissions(
      Object.fromEntries(
        permissionKeys.map((permission) => [
          permission,
          role.permissions?.[permission] === true,
        ]),
      ),
    );
  };

  const renderPermissionGroups = (
    values: Record<string, boolean>,
    setValues: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    roleName?: string,
  ) => (
    <div className="space-y-4">
      {Object.entries(permissionGroups).map(([groupName, permissions]) => (
        <fieldset key={groupName} className="rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-xs font-semibold text-slate-800">
            {t(groupName)}
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {permissions.map((permission) => {
              const isRequired =
                roleName === "Admin" &&
                requiredAdminPermissions.includes(permission);
              return (
                <label
                  key={permission}
                  className={`flex items-center gap-2 text-xs ${
                    isRequired ? "text-slate-500" : "text-slate-700"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isRequired || Boolean(values[permission])}
                    disabled={isRequired}
                    onChange={(event) =>
                      setValues((previous) => ({
                        ...previous,
                        [permission]: event.target.checked,
                      }))
                    }
                    className="rounded border-slate-300"
                  />
                  {t(permission)}
                  {isRequired && (
                    <span className="text-[10px]">{t("Required for role administration")}</span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );

  const handleDeleteRole = async (id: string) => {
    await roleService.delete(id);
    await reloadRoles();
  };

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;
    setSavingEdit(true);
    try {
      const savedRoleName = editingRole.name;
      await roleService.update(editingRole._id, {
        ...(SYSTEM_ROLES.has(editingRole.name) ? {} : { name: editName.trim() }),
        description: editDescription.trim(),
        ...(SYSTEM_ROLES.has(editingRole.name) ? {} : { status: editStatus }),
        permissions: editPermissions,
      });
      setEditingRole(null);
      if (savedRoleName === currentRole) {
        await refresh();
        window.location.reload();
        return;
      }
      await reloadRoles();
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "Failed to update role.");
    } finally {
      setSavingEdit(false);
    }
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [roleName, setRoleName] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [createPermissions, setCreatePermissions] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      await roleService.create({
        name: roleName.trim(),
        description: roleDescription.trim(),
        permissions: createPermissions,
      });
      setRoleName("");
      setRoleDescription("");
      setIsModalOpen(false);
      await reloadRoles();
    } catch (error: unknown) {
      setFormError(
        error instanceof Error ? error.message : "Failed to create role.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t("Roles & Permissions")}</h2>
          <p className="text-xs text-slate-500">{t("Configure role-based access control and system rights")}</p>
          <p className="mt-1 text-xs text-slate-500">
            {t("System role names cannot be changed or deleted. Admin role-management permissions stay enabled to prevent lockout.")}
          </p>
        </div>

        <Can permission="createRole">
          <button
            type="button"
            onClick={() => {
              setCreatePermissions({});
              setFormError("");
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <FaPlus className="text-xs" />
            {t("Create Role")}
          </button>
        </Can>
      </div>

      {(loadError || rolesLoadError) && (
        <p role="alert" className="text-xs text-red-700">
          {t(loadError || rolesLoadError)}
        </p>
      )}
      <DataTable
        columns={columns}
        data={roles}
        isLoading={loading}
        emptyMessage={t("No roles found.")}
        hasMore={hasMore}
        isLoadingMore={loadingMore}
        loadMoreError={rolesLoadError}
        onLoadMore={loadMore}
        onRetryLoadMore={loadMore}
      />
      <RoleAssignmentsSection roles={roles} />

      {editingRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] flex flex-col">
            <h3 className="text-base font-bold text-slate-900">
              {t("Edit Permissions")} — {editingRole.name}
            </h3>
            {editingRole.name === "Admin" && (
              <p className="text-xs text-slate-600">
                {t("Admin keeps the permissions required to manage roles so access cannot be locked out.")}
              </p>
            )}
            {editError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {t(editError)}
              </p>
            )}
            <form onSubmit={handleSavePermissions} className="space-y-4 overflow-y-auto flex-1">
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Role Name")}</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    disabled={SYSTEM_ROLES.has(editingRole.name)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Description")}</label>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Status")}</label>
                  <select
                    value={editStatus}
                    disabled={SYSTEM_ROLES.has(editingRole.name)}
                    onChange={(e) =>
                      setEditStatus(e.target.value as "active" | "inactive" | "disabled")
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                  >
                    <option value="active">{t("Active")}</option>
                    <option value="inactive">{t("Inactive")}</option>
                    <option value="disabled">{t("Disabled")}</option>
                  </select>
                </div>
              </div>
              {renderPermissionGroups(editPermissions, setEditPermissions, editingRole.name)}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingRole(null)}
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {savingEdit ? t("Saving...") : t("Save Permissions")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] flex flex-col">
            <h3 className="text-base font-bold text-slate-900">{t("Create Role")}</h3>
            {formError && (
              <p role="alert" className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{t(formError)}</p>
            )}
            <form onSubmit={handleCreateRole} className="space-y-3 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Role Name")}</label>
                <input
                  type="text"
                  required
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder={t("e.g. HR Manager")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              {renderPermissionGroups(createPermissions, setCreatePermissions)}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Description")}</label>
                <textarea
                  rows={2}
                  value={roleDescription}
                  onChange={(e) => setRoleDescription(e.target.value)}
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
                  {submitting ? t("Creating...") : t("Create Role")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function RoleAssignmentsSection({ roles }: { roles: RoleInterface[] }) {
  const { t } = useLanguage();
  const { user: currentUser } = useAuth();
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);
  const [selectedRole, setSelectedRole] = useState("Employee");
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

  const openRoleModal = (employee: EmployeeRecord) => {
    setError("");
    setSelectedEmployee(employee);
    setSelectedRole(employee.role || "Employee");
    setIsAssignOpen(true);
  };

  const handleAssignRole = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedEmployee) return;
    if (selectedEmployee._id === currentUser?.id) {
      setError("You cannot change your own role.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await employeeService.update(selectedEmployee._id, { role: selectedRole });
      setIsAssignOpen(false);
      await loadEmployees();
    } catch (updateError: unknown) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Failed to change employee role.",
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
      header: t("Current Role"),
      cell: (row) => (
        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700">
          {row.role || "Employee"}
        </span>
      ),
    },
    {
      header: t("Status"),
      cell: (row) => <Badge status={row.status || "active"} />,
    },
    {
      header: t("Actions"),
      cell: (row) => (
        <Can permission="updateEmployee">
          <button
            type="button"
            onClick={() => openRoleModal(row)}
            disabled={row._id === currentUser?.id}
            title={
              row._id === currentUser?.id
                ? t("You cannot change your own role.")
                : undefined
            }
            className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("Change Role")}
          </button>
        </Can>
      ),
    },
  ];

  const availableRoles = [
    "Admin",
    "HR",
    "Employee",
    ...roles
      .filter(
        (role) =>
          role.status === "active" &&
          !["Admin", "HR", "Employee"].includes(role.name),
      )
      .map((role) => role.name),
  ];

  return (
    <div className="space-y-4 pt-6 border-t border-slate-200">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t("Role Assignments")}</h3>
          <p className="text-xs text-slate-500">
            {t("Assign or change employee system roles")}
          </p>
        </div>

        <Can permission="updateEmployee">
          <button
            type="button"
            onClick={() => {
              setError("");
              setSelectedEmployee(null);
              setSelectedRole("");
              setIsAssignOpen(true);
            }}
            disabled={employees.length === 0}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FaKey className="text-xs" />
            {t("Assign Role")}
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
            <h3 className="text-base font-bold text-slate-900">
              {t("Assign Role")}
            </h3>
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                {t(error)}
              </p>
            )}
            <form onSubmit={handleAssignRole} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {t("Employee")}
                </label>
                <SearchableSelect
                  required
                  value={selectedEmployee?._id || ""}
                  onChange={(employeeId) => {
                    const employee = employees.find((item) => item._id === employeeId);
                    setSelectedEmployee(employee || null);
                    setSelectedRole("");
                  }}
                  placeholder={t("Search employee")}
                  options={employees.map((employee) => ({
                    value: employee._id,
                    label: `${employee.name}${employee.email ? ` - ${employee.email}` : ""}${employee._id === currentUser?.id ? ` (${t("You")})` : ""}`,
                    searchText: employee.email,
                    disabled: employee._id === currentUser?.id,
                  }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {t("Role")}
                </label>
                <SearchableSelect
                  required
                  value={selectedRole}
                  onChange={setSelectedRole}
                  placeholder={t("Search role")}
                  disabled={!selectedEmployee}
                  options={[
                    ...availableRoles.map((role) => ({ value: role, label: role })),
                    ...(selectedEmployee && !availableRoles.includes(selectedEmployee.role)
                      ? [{ value: selectedEmployee.role, label: selectedEmployee.role }]
                      : []),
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
                    selectedEmployee._id === currentUser?.id ||
                    !selectedRole ||
                    selectedRole === selectedEmployee.role
                  }
                  className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {submitting ? t("Saving...") : t("Save Role")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
