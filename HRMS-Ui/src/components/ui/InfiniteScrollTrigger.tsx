"use client";

import { useEffect, useRef } from "react";
import { useLanguage } from "@/context/LanguageContext";

interface InfiniteScrollTriggerProps {
  hasMore: boolean;
  loading: boolean;
  error?: string;
  autoLoadMore?: boolean;
  onLoadMore: () => void;
  onRetry?: () => void;
}

export default function InfiniteScrollTrigger({
  hasMore,
  loading,
  error,
  autoLoadMore = true,
  onLoadMore,
  onRetry,
}: InfiniteScrollTriggerProps) {
  const { t } = useLanguage();
  const targetRef = useRef<HTMLDivElement>(null);
  const requestStartedRef = useRef(false);

  useEffect(() => {
    if (!loading) requestStartedRef.current = false;
  }, [loading]);

  useEffect(() => {
    const target = targetRef.current;
    if (!target || !hasMore || loading || error || !autoLoadMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !requestStartedRef.current) {
          requestStartedRef.current = true;
          onLoadMore();
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [autoLoadMore, error, hasMore, loading, onLoadMore]);

  if (!hasMore && !error) return null;

  return (
    <div ref={targetRef} className="flex min-h-12 items-center justify-center py-3">
      {loading ? (
        <span className="text-xs text-slate-500">{t("Loading more...")}</span>
      ) : error ? (
        <div className="flex items-center gap-3 text-xs">
          <span role="alert" className="text-red-700">{t(error)}</span>
          <button
            type="button"
            onClick={onRetry || onLoadMore}
            className="font-semibold text-sky-700 hover:underline"
          >
            {t("Retry")}
          </button>
        </div>
      ) : autoLoadMore ? null : (
        <button
          type="button"
          onClick={onLoadMore}
          className="font-semibold text-sky-700 hover:underline"
        >
          {t("Load more")}
        </button>
      )}
    </div>
  );
}
