"use client";

import { useCallback, useEffect, useState } from "react";
import { assetService } from "@/services/asset.service";
import employeeService from "@/services/employee.service";
import { AssetInterface, AssetAssignInterface } from "@/types/asset.types";
import DataTable, { Column } from "@/components/ui/DataTable";
import SearchableSelect from "@/components/ui/SearchableSelect";
import Badge from "@/components/ui/Badge";
import Can from "@/components/guards/Can";
import { FaPlus, FaLaptop } from "react-icons/fa6";
import { useLanguage } from "@/context/LanguageContext";
import { useInfiniteData } from "@/hooks/useInfiniteData";

interface AssetTableProps {
  myAssetsOnly?: boolean;
}

export default function AssetTable({ myAssetsOnly = false }: AssetTableProps) {
  const { t, language } = useLanguage();
  const locale = language === "bn" ? "bn-BD" : undefined;
  const [assignments, setAssignments] = useState<AssetAssignInterface[]>([]);
  const [assignedQuantities, setAssignedQuantities] = useState<Record<string, number>>({});
  const fetchAssets = useCallback(async (page: number, limit: number) => {
    if (myAssetsOnly) {
      const response = await assetService.getMyAssets();
      const myAssignments = response?.data || [];
      const assignedAssets = new Map<string, AssetInterface>();
      for (const assignment of myAssignments) {
        if (typeof assignment.asset === "object" && assignment.asset) {
          assignedAssets.set(assignment.asset._id, assignment.asset);
        }
      }
      setAssignments(myAssignments);
      return Array.from(assignedAssets.values()).slice((page - 1) * limit, page * limit);
    }

    const [assetsResponse, countsResponse] = await Promise.all([
      assetService.getAll(page, limit),
      page === 1 ? assetService.getAssignmentCounts() : Promise.resolve(null),
    ]);
    if (countsResponse?.data) {
      setAssignedQuantities(
        Object.fromEntries(
          countsResponse.data.map(({ assetId, total }) => [assetId, total]),
        ),
      );
    }
    return assetsResponse?.data || [];
  }, [myAssetsOnly]);
  const {
    data: assets,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    reload: loadAssets,
    loadMore,
  } = useInfiniteData(fetchAssets);

  const getAssignedQty = (assetId: string) =>
    myAssetsOnly
      ? assignments
          .filter((assignment) => {
            const id =
              typeof assignment.asset === "object" && assignment.asset !== null
                ? assignment.asset._id
                : assignment.asset;
            return id === assetId && assignment.status !== "returned";
          })
          .reduce((sum, assignment) => sum + (assignment.itemQty || 0), 0)
      : assignedQuantities[assetId] || 0;

  const columns: Column<AssetInterface>[] = [
    {
      header: t("Asset Name"),
      accessorKey: "assetName",
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-sky-50 text-sky-600">
            <FaLaptop className="text-sm" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">{row.assetName}</p>
            {row.description && <p className="text-xs text-slate-500">{row.description}</p>}
          </div>
        </div>
      ),
    },
    {
      header: t("Serial Number"),
      accessorKey: "serialNumber",
      cell: (row) => <span className="font-mono text-xs">{row.serialNumber || "N/A"}</span>,
    },
    myAssetsOnly
      ? {
          header: t("Assigned quantity"),
          cell: (row) => <span className="font-semibold">{getAssignedQty(row._id)}</span>,
        }
      : {
          header: t("Total Stock"),
          cell: (row) => {
            const assigned = getAssignedQty(row._id);
            return <span className="font-semibold">{(row.qty || 0) + assigned}</span>;
          },
        },
    ...(!myAssetsOnly
      ? [
          {
            header: t("Total Assigned"),
            cell: (row: AssetInterface) => (
              <span className="font-semibold text-amber-600">{getAssignedQty(row._id)}</span>
            ),
          },
          {
            header: t("Remaining Qty"),
            accessorKey: "qty" as const,
            cell: (row: AssetInterface) => <span className="font-semibold text-emerald-600">{row.qty}</span>,
          },
        ]
      : [
          {
            header: "Assigned since",
            cell: (row: AssetInterface) => {
              const assignedOn = assignments.find((item) => {
                const assetId = typeof item.asset === "object" && item.asset ? item.asset._id : item.asset;
                return assetId === row._id;
              })?.createdAt;
              return <span className="text-xs text-slate-600">{assignedOn ? new Date(assignedOn).toLocaleDateString(locale) : "—"}</span>;
            },
          },
        ]),
    {
      header: t("Status"),
      accessorKey: "status",
      cell: (row) => {
        const assignmentStatus = assignments.find((item) => {
          const assetId = typeof item.asset === "object" && item.asset ? item.asset._id : item.asset;
          return assetId === row._id;
        })?.status;
        return <Badge status={myAssetsOnly ? assignmentStatus || row.status : row.status} />;
      },
    },
    ...(!myAssetsOnly
      ? [
          {
            header: t("Actions"),
            cell: (row: AssetInterface) => (
              <div className="flex items-center gap-2">
                <Can permission="updateAsset">
                  <button
                    type="button"
                    onClick={() => openEditAsset(row)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    {t("Edit")}
                  </button>
                </Can>
                <Can permission="deleteAsset">
                  <button
                    type="button"
                    onClick={() => handleDeleteAsset(row._id)}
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
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetName, setAssetName] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const openEditAsset = (asset: AssetInterface) => {
    setEditingAssetId(asset._id);
    setAssetName(asset.assetName);
    setSerialNumber(asset.serialNumber || "");
    setQty(asset.qty || 1);
    setFormError("");
    setIsModalOpen(true);
  };

  const handleDeleteAsset = async (id: string) => {
    await assetService.delete(id);
    await loadAssets();
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      const payload = {
        assetName: assetName.trim(),
        serialNumber: serialNumber.trim() || undefined,
        qty,
      };
      if (editingAssetId) {
        await assetService.update(editingAssetId, payload);
      } else {
        await assetService.create(payload);
      }
      setAssetName("");
      setSerialNumber("");
      setQty(1);
      setEditingAssetId(null);
      setIsModalOpen(false);
      await loadAssets();
    } catch (error: unknown) {
      setFormError(
        error instanceof Error ? error.message : "Failed to save asset.",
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
            {myAssetsOnly ? t("My Assigned Assets") : t("Asset Inventory")}
          </h2>
          <p className="text-xs text-slate-500">
            {myAssetsOnly ? t("Equipment and hardware currently assigned to you") : t("Manage company physical devices and hardware")}
          </p>
        </div>

        {!myAssetsOnly && (
          <Can permission="createAsset">
            <button
              type="button"
              onClick={() => {
                setEditingAssetId(null);
                setAssetName("");
                setSerialNumber("");
                setQty(1);
                setFormError("");
                setIsModalOpen(true);
              }}
              className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
            >
              <FaPlus className="text-xs" />
              {t("Add Asset")}
            </button>
          </Can>
        )}
      </div>

      {loadError && (
        <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {t(loadError)}
        </p>
      )}
      <DataTable
        columns={columns}
        data={assets}
        isLoading={loading}
        emptyMessage={t(myAssetsOnly ? "No assets are assigned to you." : "No assets found.")}
        hasMore={hasMore}
        isLoadingMore={loadingMore}
        loadMoreError={loadError}
        onLoadMore={loadMore}
        onRetryLoadMore={loadMore}
      />

      {!myAssetsOnly && (
        <AssetAssignmentsSection
          assets={assets}
          onRefreshAssets={async () => {
            await loadAssets();
          }}
        />
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {editingAssetId ? t("Edit Asset") : t("Add Asset")}
            </h3>
            {formError && (
              <p role="alert" className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{t(formError)}</p>
            )}
            <form onSubmit={handleCreateAsset} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Asset Name")}</label>
                <input
                  type="text"
                  required
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder={t("e.g. MacBook Pro 14")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Serial Number")}</label>
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder={t("Optional")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t("Quantity")}</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={qty === 0 ? "" : qty}
                    onChange={(e) =>
                      setQty(e.target.value === "" ? 0 : Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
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
                  {submitting ? t("Adding...") : t("Add Asset")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function AssetAssignmentsSection({
  assets,
  onRefreshAssets,
}: {
  assets: AssetInterface[];
  onRefreshAssets: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const fetchAssignmentPage = useCallback(async (page: number, limit: number) => {
    const response = await assetService.getAssignments(page, limit);
    return response.data || [];
  }, []);
  const {
    data: assignments,
    loading,
    loadingMore,
    hasMore,
    error: assignmentLoadError,
    reload: loadAssignments,
    loadMore,
  } = useInfiniteData(fetchAssignmentPage);
  const [employees, setEmployees] = useState<{ _id: string; name?: string; email?: string }[]>([]);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [itemQty, setItemQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    employeeService
      .getAll()
      .then((response) => setEmployees(response.data || []))
      .catch((loadError: unknown) =>
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load employees for asset assignment.",
        ),
      );
  }, []);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await assetService.assignAsset({
        asset: selectedAsset,
        user: selectedUser,
        itemQty,
      });
      setIsAssignOpen(false);
      await Promise.all([loadAssignments(), onRefreshAssets()]);
    } catch (assignmentError: unknown) {
      setError(
        assignmentError instanceof Error
          ? assignmentError.message
          : "Failed to assign asset.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const assignColumns: Column<AssetAssignInterface>[] = [
    {
      header: t("Asset"),
      cell: (row) => {
        const assetName =
          typeof row.asset === "string" ? row.asset : row.asset.assetName;
        return <span className="font-medium text-slate-900">{assetName || "Asset"}</span>;
      },
    },
    {
      header: t("Assigned To"),
      cell: (row) => {
        const userName =
          typeof row.user === "string"
            ? row.user
            : row.user.name || row.user.email;
        return <span className="text-slate-700">{userName || "User"}</span>;
      },
    },
    {
      header: t("Qty"),
      accessorKey: "itemQty",
      cell: (row) => <span className="font-semibold">{row.itemQty}</span>,
    },
    {
      header: t("Status"),
      accessorKey: "status",
      cell: (row) => <Badge status={row.status} />,
    },
    {
      header: t("Actions"),
      cell: (row) => (
        <div className="flex items-center gap-2">
          {row.status !== "returned" && (
            <Can permission="assignAsset">
              <button
                type="button"
                onClick={async () => {
                  await assetService.returnAsset(row._id);
                  await Promise.all([loadAssignments(), onRefreshAssets()]);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-medium border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              >
                {t("Return")}
              </button>
            </Can>
          )}
          <Can permission="assignAsset">
            <button
              type="button"
              onClick={async () => {
                const nextQty = window.prompt(t("Enter new quantity:"), String(row.itemQty));
                if (nextQty && Number(nextQty) > 0) {
                  await assetService.updateAssignment(row._id, { itemQty: Number(nextQty) });
                  await Promise.all([loadAssignments(), onRefreshAssets()]);
                }
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              {t("Edit")}
            </button>
          </Can>
          <Can permission="assignAsset">
            <button
              type="button"
              onClick={async () => {
                await assetService.deleteAssignment(row._id);
                await Promise.all([loadAssignments(), onRefreshAssets()]);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-red-200 text-red-600 hover:bg-red-50"
            >
              {t("Delete")}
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
          <h3 className="text-lg font-bold text-slate-900">{t("Asset Assignments")}</h3>
          <p className="text-xs text-slate-500">{t("Assign physical assets to employees")}</p>
        </div>

        <Can permission="assignAsset">
          <button
            type="button"
            onClick={() => {
              setError("");
              setSelectedAsset("");
              setSelectedUser("");
              setIsAssignOpen(true);
            }}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <FaPlus className="text-xs" />
            {t("Assign Asset")}
          </button>
        </Can>
      </div>

      <DataTable
        columns={assignColumns}
        data={assignments}
        isLoading={loading}
        emptyMessage={t("No asset assignments found.")}
        hasMore={hasMore}
        isLoadingMore={loadingMore}
        loadMoreError={assignmentLoadError}
        onLoadMore={loadMore}
        onRetryLoadMore={loadMore}
      />

      {isAssignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">{t("Assign Asset to User")}</h3>
            {error && (
              <p role="alert" className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{t(error)}</p>
            )}
            <form onSubmit={handleAssign} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Asset")}</label>
                <SearchableSelect
                  required
                  value={selectedAsset}
                  onChange={setSelectedAsset}
                  placeholder={t("Search asset")}
                  options={assets.map((asset) => ({
                    value: asset._id,
                    label: `${asset.assetName} (${t("Available")}: ${asset.qty})`,
                    searchText: asset.serialNumber,
                  }))}
                />
              </div>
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
                <label className="block text-xs font-medium text-slate-700 mb-1">{t("Quantity")}</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={itemQty}
                  onChange={(e) => setItemQty(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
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
                  {submitting ? t("Assigning...") : t("Assign Asset")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
