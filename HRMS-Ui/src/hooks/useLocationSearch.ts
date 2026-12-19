"use client";

import { useSyncExternalStore } from "react";

const subscribeToLocationSearch = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

const getLocationSearch = () => window.location.search;
const getServerLocationSearch = () => "";

export function useLocationSearch() {
  return useSyncExternalStore(
    subscribeToLocationSearch,
    getLocationSearch,
    getServerLocationSearch,
  );
}
