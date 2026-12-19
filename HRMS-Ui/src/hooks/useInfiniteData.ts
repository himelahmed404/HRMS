"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const INFINITE_PAGE_SIZE = 50;

export function useInfiniteData<T>(
  fetchPage: (page: number, limit: number) => Promise<T[]>,
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState("");
  const pageRef = useRef(0);
  const busyRef = useRef(false);
  const requestIdRef = useRef(0);

  const loadPage = useCallback(
    async (reset: boolean) => {
      if (!reset && busyRef.current) return;
      const requestId = reset ? ++requestIdRef.current : requestIdRef.current;
      busyRef.current = true;
      if (reset) {
        pageRef.current = 0;
        setData([]);
        setHasMore(true);
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError("");

      const nextPage = pageRef.current + 1;
      try {
        const pageData = await fetchPage(nextPage, INFINITE_PAGE_SIZE);
        if (requestId !== requestIdRef.current) return;
        setData((current) => (reset ? pageData : [...current, ...pageData]));
        pageRef.current = nextPage;
        setHasMore(pageData.length === INFINITE_PAGE_SIZE);
      } catch (loadError) {
        if (requestId !== requestIdRef.current) return;
        setError(
          loadError instanceof Error ? loadError.message : "Unable to load records.",
        );
      } finally {
        if (requestId === requestIdRef.current) {
          busyRef.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [fetchPage],
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadPage(true));
  }, [loadPage]);

  const reload = useCallback(() => loadPage(true), [loadPage]);
  const loadMore = useCallback(() => loadPage(false), [loadPage]);

  return {
    data,
    setData,
    loading,
    loadingMore,
    hasMore,
    error,
    reload,
    loadMore,
  };
}
