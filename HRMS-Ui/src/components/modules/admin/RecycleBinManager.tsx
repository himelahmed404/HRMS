"use client";

import { useEffect, useState } from "react";
import { roleService } from "@/services/role.service";
import { departmentService } from "@/services/department.service";
import { shiftService } from "@/services/shift.service";
import { assetService } from "@/services/asset.service";
import { RoleInterface } from "@/types/role.types";
import { DepartmentInterface } from "@/types/department.types";
import { ShiftInterface } from "@/types/shift.types";
import { AssetInterface } from "@/types/asset.types";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import {
  LuRotateCcw,
  LuShieldCheck,
  LuBuilding2,
  LuClock,
  LuLaptop,
  LuTrash2,
  LuCheck,
  LuRefreshCw,
} from "react-icons/lu";

type BinTab = "roles" | "departments" | "shifts" | "assets";

export default function RecycleBinManager() {
  const [activeTab, setActiveTab] = useState<BinTab>("roles");
  const [loading, setLoading] = useState(true);

  // Deleted Data State
  const [deletedRoles, setDeletedRoles] = useState<RoleInterface[]>([]);
  const [deletedDepartments, setDeletedDepartments] = useState<DepartmentInterface[]>([]);
  const [deletedShifts, setDeletedShifts] = useState<ShiftInterface[]>([]);
  const [deletedAssets, setDeletedAssets] = useState<AssetInterface[]>([]);

  // Action State
  const [selectedItem, setSelectedItem] = useState<{ id: string; name: string; type: BinTab } | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const loadAllRecycleBins = async () => {
    setLoading(true);
    try {
      const [roleRes, deptRes, shiftRes, assetRes] = await Promise.all([
        roleService.getRecycleBin().catch(() => ({ data: [] })),
        departmentService.getRecycleBin().catch(() => ({ data: [] })),
        shiftService.getRecycleBin().catch(() => ({ data: [] })),
        assetService.getRecycleBin().catch(() => ({ data: [] })),
      ]);

      setDeletedRoles(roleRes?.data || []);
      setDeletedDepartments(deptRes?.data || []);
      setDeletedShifts(shiftRes?.data || []);
      setDeletedAssets(assetRes?.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllRecycleBins();
  }, []);

  const openRestoreDialog = (id: string, name: string, type: BinTab) => {
    setSelectedItem({ id, name, type });
    setIsConfirmOpen(true);
  };

  const handleConfirmRestore = async () => {
    if (!selectedItem) return;
    setRestoring(true);
    try {
      if (selectedItem.type === "roles") {
        await roleService.restore(selectedItem.id);
      } else if (selectedItem.type === "departments") {
        await departmentService.restore(selectedItem.id);
      } else if (selectedItem.type === "shifts") {
        await shiftService.restore(selectedItem.id);
      } else if (selectedItem.type === "assets") {
        await assetService.restore(selectedItem.id);
      }

      setIsConfirmOpen(false);
      showToast(`${selectedItem.name} restored successfully!`);
      loadAllRecycleBins();
    } catch (err: any) {
      alert(err.message || "Failed to restore resource.");
    } finally {
      setRestoring(false);
    }
  };

  const tabs = [
    {
      id: "roles" as BinTab,
      label: "Roles",
      icon: LuShieldCheck,
      count: deletedRoles.length,
    },
    {
      id: "departments" as BinTab,
      label: "Departments",
      icon: LuBuilding2,
      count: deletedDepartments.length,
    },
    {
      id: "shifts" as BinTab,
      label: "Work Shifts",
      icon: LuClock,
      count: deletedShifts.length,
    },
    {
      id: "assets" as BinTab,
      label: "Assets",
      icon: LuLaptop,
      count: deletedAssets.length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2.5 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold animate-fade-in border border-slate-700">
          <LuCheck className="text-emerald-400 text-base" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Admin Recycle Bin
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Centralized recovery center for soft-deleted roles, organizational units, work schedules, and assets.
          </p>
        </div>

        <button
          onClick={loadAllRecycleBins}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-2xs self-start sm:self-auto"
        >
          <LuRefreshCw className={`text-xs ${loading ? "animate-spin" : ""}`} />
          <span>Refresh Bin</span>
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
                isActive
                  ? "bg-[#0084f4] text-white shadow-xs"
                  : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80"
              }`}
            >
              <Icon className="text-base" />
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Panels */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        {/* Roles Tab */}
        {activeTab === "roles" && (
          <div className="divide-y divide-slate-100">
            {deletedRoles.length === 0 ? (
              <EmptyBinView message="No soft-deleted roles in the recycle bin." />
            ) : (
              deletedRoles.map((role) => (
                <div
                  key={role._id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition"
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-lg shrink-0 border border-purple-100">
                      <LuShieldCheck />
                    </div>
                    <div>
                      <h4 className="font-semibold text-slate-900 text-sm">
                        {role.name}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {role.description || "No description provided."}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Deleted: {role.deletedAt ? new Date(role.deletedAt).toLocaleString() : "Recently"}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => openRestoreDialog(role._id, role.name, "roles")}
                    className="flex items-center gap-2 self-start sm:self-auto bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
                  >
                    <LuRotateCcw className="text-xs" />
                    <span>Restore Role</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Departments Tab */}
        {activeTab === "departments" && (
          <div className="divide-y divide-slate-100">
            {deletedDepartments.length === 0 ? (
              <EmptyBinView message="No soft-deleted departments in the recycle bin." />
            ) : (
              deletedDepartments.map((dept) => (
                <div
                  key={dept._id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition"
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg shrink-0 border border-emerald-100">
                      <LuBuilding2 />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-slate-900 text-sm">
                          {dept.name}
                        </h4>
                        {dept.dept_id && (
                          <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">
                            {dept.dept_id}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {dept.description || "Department unit"}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      openRestoreDialog(dept._id, dept.name, "departments")
                    }
                    className="flex items-center gap-2 self-start sm:self-auto bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
                  >
                    <LuRotateCcw className="text-xs" />
                    <span>Restore Department</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Shifts Tab */}
        {activeTab === "shifts" && (
          <div className="divide-y divide-slate-100">
            {deletedShifts.length === 0 ? (
              <EmptyBinView message="No soft-deleted work shifts in the recycle bin." />
            ) : (
              deletedShifts.map((shift) => (
                <div
                  key={shift._id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition"
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0084f4] flex items-center justify-center text-lg shrink-0 border border-sky-100">
                      <LuClock />
                    </div>
                    <div>
                      <h4 className="font-semibold text-slate-900 text-sm">
                        {shift.shiftTitle}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Hours: {shift.startAt} - {shift.endAt} · Off-Day: Day {shift.offDay}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      openRestoreDialog(shift._id, shift.shiftTitle, "shifts")
                    }
                    className="flex items-center gap-2 self-start sm:self-auto bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
                  >
                    <LuRotateCcw className="text-xs" />
                    <span>Restore Shift</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Assets Tab */}
        {activeTab === "assets" && (
          <div className="divide-y divide-slate-100">
            {deletedAssets.length === 0 ? (
              <EmptyBinView message="No soft-deleted hardware assets in the recycle bin." />
            ) : (
              deletedAssets.map((asset) => (
                <div
                  key={asset._id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition"
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-lg shrink-0 border border-indigo-100">
                      <LuLaptop />
                    </div>
                    <div>
                      <h4 className="font-semibold text-slate-900 text-sm">
                        {asset.assetName}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {asset.serialNumber ? `S/N: ${asset.serialNumber} · ` : ""}
                        {asset.description || "Company asset"}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      openRestoreDialog(asset._id, asset.assetName, "assets")
                    }
                    className="flex items-center gap-2 self-start sm:self-auto bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition"
                  >
                    <LuRotateCcw className="text-xs" />
                    <span>Restore Asset</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmRestore}
        title="Restore Soft-Deleted Resource"
        message={`Are you sure you want to restore '${selectedItem?.name}'? It will immediately return to active system availability.`}
        confirmText={restoring ? "Restoring..." : "Confirm Restore"}
        variant="primary"
      />
    </div>
  );
}

function EmptyBinView({ message }: { message: string }) {
  return (
    <div className="p-12 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-300 flex items-center justify-center text-2xl mb-3 border border-slate-100">
        <LuTrash2 />
      </div>
      <p className="text-sm font-semibold text-slate-700">{message}</p>
      <p className="text-xs text-slate-400 mt-1 max-w-sm">
        Items soft-deleted across departments, roles, shifts, and assets will appear here for recovery.
      </p>
    </div>
  );
}

