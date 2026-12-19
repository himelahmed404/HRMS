"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Helmet } from "react-helmet-async";
import reviewQueueService, {
  REVIEW_QUEUE_CHANGED_EVENT,
  REVIEW_QUEUE_SEEN_EVENT,
  ReviewQueueItem,
  ReviewQueueItemType,
} from "@/services/reviewQueue.service";
import apiClient from "@/services/api.client";
import { useLanguage } from "@/context/LanguageContext";
import { useInfiniteData } from "@/hooks/useInfiniteData";
import InfiniteScrollTrigger from "@/components/ui/InfiniteScrollTrigger";

const subscribeToNotificationPermission = (onChange: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
};

const getNotificationPermission = (): NotificationPermission | "unsupported" =>
  typeof window === "undefined" || !("Notification" in window)
    ? "unsupported"
    : Notification.permission;

const getServerNotificationPermission = (): NotificationPermission => "default";

const getReviewQueueItemKey = (item: ReviewQueueItem) =>
  `${item.type}-${item.id}`;

const getSubmittedTimestamp = (item: ReviewQueueItem) => {
  const timestamp = item.submittedAt ? Date.parse(item.submittedAt) : Number.NaN;
  return Number.isFinite(timestamp) ? timestamp : null;
};

const formatSubmittedAt = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export default function ReviewQueuePage() {
  const { t } = useLanguage();
  const notificationPermission = useSyncExternalStore(
    subscribeToNotificationPermission,
    getNotificationPermission,
    getServerNotificationPermission,
  );
  const [filter, setFilter] = useState<ReviewQueueItemType | "">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<
    "newest" | "oldest" | "requester" | "type"
  >("newest");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fetchReviewPage = useCallback(async (page: number, limit: number) => {
    const response = await reviewQueueService.getAll(filter || undefined, page, limit);
    return response.data || [];
  }, [filter]);
  const {
    data: items,
    setData: setItems,
    loading,
    loadingMore,
    hasMore,
    error: loadError,
    loadMore,
  } = useInfiniteData(fetchReviewPage);

  const visibleItems = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    const matchingItems = items.filter((item) => {
      if (!query) return true;
      const searchableText = [
        item.title,
        t(item.title),
        item.type,
        t(item.type),
        item.requesterName,
        item.requesterEmail,
        item.details,
        item.status,
      ]
        .join(" ")
        .toLocaleLowerCase();
      return searchableText.includes(query);
    });

    return matchingItems.sort((left, right) => {
      if (sortOrder === "requester") {
        return left.requesterName.localeCompare(right.requesterName, undefined, {
          sensitivity: "base",
        });
      }
      if (sortOrder === "type") {
        return t(left.type).localeCompare(t(right.type), undefined, {
          sensitivity: "base",
        });
      }

      const leftTimestamp = getSubmittedTimestamp(left);
      const rightTimestamp = getSubmittedTimestamp(right);
      if (leftTimestamp === null) return rightTimestamp === null ? 0 : 1;
      if (rightTimestamp === null) return -1;
      return sortOrder === "newest"
        ? rightTimestamp - leftTimestamp
        : leftTimestamp - rightTimestamp;
    });
  }, [items, searchQuery, sortOrder, t]);

  const enableBrowserNotifications = async () => {
    if (!("Notification" in window)) {
      setMessage({
        type: "error",
        text: t("This browser does not support notifications."),
      });
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setMessage({
        type: permission === "granted" ? "success" : "error",
        text:
          permission === "granted"
            ? t("Browser notifications enabled.")
            : t("Browser notification permission was not granted."),
      });
    } catch (error) {
      console.error("Failed to request browser notification permission.", error);
      setMessage({
        type: "error",
        text: t("Unable to enable browser notifications."),
      });
    }
  };

  useEffect(() => {
    window.dispatchEvent(new Event(REVIEW_QUEUE_SEEN_EVENT));
  }, []);

  const handleAction = async (
    item: ReviewQueueItem,
    action: "approved" | "rejected"
  ) => {
    const itemKey = getReviewQueueItemKey(item);
    setBusyId(itemKey);
    setMessage(null);
    try {
      await reviewQueueService.process(item.type, item.id, action);
      setItems((prev) => prev.filter((i) => getReviewQueueItemKey(i) !== itemKey));
      window.dispatchEvent(new Event(REVIEW_QUEUE_CHANGED_EVENT));
      setMessage({
        type: "success",
        text: `${t(item.title)} ${t(action)}.`,
      });
    } catch {
      setMessage({
        type: "error",
        text: t(`Failed to ${action} item.`),
      });
    } finally {
      setBusyId(null);
    }
  };

  const displayMessage = loadError
    ? {
        type: "error" as const,
        text: `${t("Failed to load the review queue. Check your HR or Admin access.")} ${loadError}`,
      }
    : message;

  return (
    <>
      <Helmet>
        <title>{t("Review Queue")} | EuITSols HRMS</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t("Review Queue")}</h2>
            <p className="text-xs text-slate-500">
              {t("Review pending requests")}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            {notificationPermission === "default" && (
              <button
                type="button"
                onClick={() => void enableBrowserNotifications()}
                className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-medium text-sky-700 hover:bg-sky-100"
              >
                {t("Enable browser notifications")}
              </button>
            )}
            {notificationPermission === "granted" && (
              <span role="status" className="self-center text-xs font-medium text-emerald-700">
                {t("Browser notifications enabled.")}
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(16rem,1fr)_14rem_14rem]">
          <label>
            <span className="sr-only">{t("Search pending requests")}</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t("Search by requester, type, or details")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </label>
          <label>
            <span className="sr-only">{t("Filter by request type")}</span>
            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as ReviewQueueItemType | "")
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">{t("All Pending")}</option>
              <option value="leave">{t("Leave Requests")}</option>
              <option value="resignation">{t("Resignations")}</option>
              <option value="attendance-correction">
                {t("Attendance Corrections")}
              </option>
            </select>
          </label>
          <label>
            <span className="sr-only">{t("Sort review requests")}</span>
            <select
              value={sortOrder}
              onChange={(event) =>
                setSortOrder(
                  event.target.value as
                    | "newest"
                    | "oldest"
                    | "requester"
                    | "type",
                )
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="newest">{t("Newest first")}</option>
              <option value="oldest">{t("Oldest first")}</option>
              <option value="requester">{t("Requester A-Z")}</option>
              <option value="type">{t("Request type")}</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-slate-500">
          {t("Showing")} {visibleItems.length} {t("of")} {items.length}{" "}
          {t("requests")}
        </p>

        {notificationPermission === "denied" && (
          <p role="status" className="text-xs text-slate-500">
            {t("Browser notifications are blocked in your browser settings.")}
          </p>
        )}
        {notificationPermission === "unsupported" && (
          <p role="status" className="text-xs text-slate-500">
            {t("This browser does not support notifications.")}
          </p>
        )}

        {displayMessage && (
          <div
            role={displayMessage.type === "error" ? "alert" : "status"}
            aria-live="polite"
            className={`px-4 py-3 rounded-xl text-sm border ${
              displayMessage.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {displayMessage.text}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {t("Loading review queue...")}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {items.length === 0
                ? t("No pending items to review.")
                : hasMore
                  ? t("No loaded requests match your search. Load more to continue searching.")
                  : t("No requests match your search.")}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleItems.map((item) => (
                <div
                  key={getReviewQueueItemKey(item)}
                  className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 capitalize">
                        {t(item.type)}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {t(item.title)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {item.requesterName}
                      {item.requesterEmail ? ` (${item.requesterEmail})` : ""}
                    </p>
                    {item.submittedAt && formatSubmittedAt(item.submittedAt) && (
                      <p className="text-xs text-slate-500">
                        {t("Submitted")}{" "}
                        <time dateTime={item.submittedAt}>
                          {formatSubmittedAt(item.submittedAt)}
                        </time>
                      </p>
                    )}
                    <p className="text-xs text-slate-500">{item.details}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === getReviewQueueItemKey(item)}
                      onClick={() => handleAction(item, "approved")}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {t("Approve")}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === getReviewQueueItemKey(item)}
                      onClick={() => handleAction(item, "rejected")}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {t("Reject")}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === getReviewQueueItemKey(item)}
                      onClick={async () => {
                        const itemKey = getReviewQueueItemKey(item);
                        setBusyId(itemKey);
                        setMessage(null);
                        try {
                          await apiClient.delete(`/review-queue/${item.type}/${item.id}`);
                          setItems((prev) =>
                            prev.filter((i) => getReviewQueueItemKey(i) !== itemKey),
                          );
                          window.dispatchEvent(new Event(REVIEW_QUEUE_CHANGED_EVENT));
                          setMessage({
                            type: "success",
                            text: t("Review item deleted."),
                          });
                        } catch {
                          setMessage({
                            type: "error",
                            text: t("Failed to delete review item."),
                          });
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      {t("Delete")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <InfiniteScrollTrigger
          hasMore={hasMore && !loading}
          loading={loadingMore}
          error={loadError}
          autoLoadMore={!searchQuery.trim()}
          onLoadMore={loadMore}
          onRetry={loadMore}
        />
      </div>
    </>
  );
}
