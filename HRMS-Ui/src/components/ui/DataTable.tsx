"use client";

import { ReactNode } from "react";
import { useLanguage } from "@/context/LanguageContext";
import InfiniteScrollTrigger from "@/components/ui/InfiniteScrollTrigger";

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  emptyMessage?: string;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  loadMoreError?: string;
  onLoadMore?: () => void;
  onRetryLoadMore?: () => void;
}

export default function DataTable<T extends { _id?: string; id?: string }>({
  columns,
  data,
  isLoading = false,
  emptyMessage = "No records found.",
  hasMore = false,
  isLoadingMore = false,
  loadMoreError,
  onLoadMore,
  onRetryLoadMore,
}: DataTableProps<T>) {
  const { t } = useLanguage();
  if (isLoading) {
    return (
      <div className="flex h-48 w-full items-center justify-center bg-white rounded-xl border border-slate-200">
        <span className="loading loading-spinner text-sky-600"></span>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                {columns.map((col, idx) => (
                  <th key={idx} className={`px-6 py-3.5 font-semibold ${col.className || ""}`}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-6 py-12 text-center text-slate-400"
                  >
                    {t(emptyMessage)}
                  </td>
                </tr>
              ) : (
                data.map((row, rowIdx) => {
                  const rowKey = row._id || row.id || String(rowIdx);
                  return (
                    <tr
                      key={rowKey}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      {columns.map((col, colIdx) => (
                        <td key={colIdx} className={`px-6 py-4 whitespace-nowrap ${col.className || ""}`}>
                          {col.cell
                            ? col.cell(row)
                            : col.accessorKey
                            ? String(row[col.accessorKey] ?? "-")
                            : null}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {onLoadMore && (
        <InfiniteScrollTrigger
          hasMore={hasMore}
          loading={isLoadingMore}
          error={loadMoreError}
          onLoadMore={onLoadMore}
          onRetry={onRetryLoadMore}
        />
      )}
    </div>
  );
}
