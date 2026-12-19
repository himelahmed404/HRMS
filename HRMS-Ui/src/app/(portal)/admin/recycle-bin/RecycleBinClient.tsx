"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import recycleBinService, {
  RecycleBinEntityType,
  RecycleBinItem,
} from "@/services/recycleBin.service";

const TYPE_LABELS: Record<RecycleBinEntityType, string> = {
  department: "Department",
  asset: "Asset",
  assetAssign: "Asset Assignment",
  user: "User",
};

export default function RecycleBinPage() {
  const [items, setItems] = useState<RecycleBinItem[]>([]);
  const [filter, setFilter] = useState<RecycleBinEntityType | "">("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadItems = useCallback(async () => {
    try {
      const res = await recycleBinService.getAll(filter || undefined);
      setItems(res.data ?? []);
    } catch {
      setMessage({
        type: "error",
        text: "Failed to load recycle bin items. Admin access is required.",
      });
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void Promise.resolve().then(loadItems);
  }, [loadItems]);

  const handleRestore = async (item: RecycleBinItem) => {
    setBusyId(item.id);
    setMessage(null);
    try {
      await recycleBinService.restore(item.type, item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setMessage({ type: "success", text: `Restored "${item.name}".` });
    } catch {
      setMessage({ type: "error", text: `Failed to restore "${item.name}".` });
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (item: RecycleBinItem) => {
    setBusyId(item.id);
    setMessage(null);
    try {
      await recycleBinService.permanentDelete(item.type, item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setMessage({ type: "success", text: `Permanently deleted "${item.name}".` });
    } catch {
      setMessage({ type: "error", text: `Failed to delete "${item.name}".` });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <Helmet>
        <title>Recycle Bin | EuITSols HRMS</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Recycle Bin</h2>
            <p className="text-xs text-slate-500">
              Restore or permanently delete soft-deleted records across the system
            </p>
          </div>

          <select
            value={filter}
            onChange={(e) => {
              setLoading(true);
              setFilter(e.target.value as RecycleBinEntityType | "");
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">All Types</option>
            <option value="department">Departments</option>
            <option value="asset">Assets</option>
            <option value="assetAssign">Asset Assignments</option>
            <option value="user">Users</option>
          </select>
        </div>

        {message && (
          <div
            className={`px-4 py-3 rounded-xl text-sm border ${
              message.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading deleted items...
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Recycle bin is empty.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Details</th>
                    <th className="px-4 py-3 font-medium">Deleted At</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={`${item.type}-${item.id}`} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">{item.name}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                          {TYPE_LABELS[item.type]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.details}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {item.deletedAt
                          ? new Date(item.deletedAt).toLocaleString()
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleRestore(item)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handlePermanentDelete(item)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Delete Forever
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
