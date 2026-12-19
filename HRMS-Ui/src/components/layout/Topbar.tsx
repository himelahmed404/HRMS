"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { signOut } from "@/lib/auth";
import { useState, useRef, useEffect } from "react";
import {
  ACCOUNT_MENU,
  ROLE_OVERVIEW_MENUS,
  SUPPORT_MENU,
} from "@/config/navigation.config";
import type { AppRole } from "@/types/auth.types";
import { globalSearchService } from "@/services/globalSearch.service";
import type { GlobalSearchResult } from "@/services/globalSearch.service";
import {
  LuSearch,
  LuChevronDown,
  LuUser,
  LuSettings,
  LuLogOut,
  LuMenu,
} from "react-icons/lu";
import { useLanguage } from "@/context/LanguageContext";

export default function Topbar() {
  const { t } = useLanguage();
  const { user, role, refresh } = useAuth();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [recordResults, setRecordResults] = useState<GlobalSearchResult[]>([]);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcut: Ctrl + K (or Cmd + K) to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Click outside listener for dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    window.addEventListener("auth-user-updated", refresh);
    return () => window.removeEventListener("auth-user-updated", refresh);
  }, [refresh]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) return;

    let active = true;
    const timeout = window.setTimeout(() => {
      setIsSearchLoading(true);
      globalSearchService.search(query)
        .then((response) => {
          if (active) setRecordResults(response.data || []);
        })
        .catch((error: unknown) => {
          if (active) {
            setSearchError(error instanceof Error ? t(error.message) : t("Search is unavailable."));
          }
        })
        .finally(() => {
          if (active) setIsSearchLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [searchQuery]);

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      router.replace("/login");
    }
  };

  // Helper for computing 2-letter initials (e.g. "Sana Ahmed" -> "SA")
  const getInitials = (name?: string, email?: string) => {
    if (name) {
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      }
      return name.slice(0, 2).toUpperCase();
    }
    if (email) {
      return email.slice(0, 2).toUpperCase();
    }
    return "SA";
  };

  const displayName = user?.name || "User";
  const displayRole = role || "Employee";
  const initials = getInitials(user?.name, user?.email);
  const query = searchQuery.trim().toLowerCase();
  const roleNavigation = role && role in ROLE_OVERVIEW_MENUS
    ? ROLE_OVERVIEW_MENUS[role as AppRole]
    : [];
  const pageResults: GlobalSearchResult[] = query.length >= 2
    ? [...roleNavigation, ...ACCOUNT_MENU, ...SUPPORT_MENU]
        .filter((item) => item.title.toLowerCase().includes(query))
        .map((item) => ({
          id: item.href,
          type: "page",
          title: t(item.title),
          description: t("Go to page"),
          href: item.href,
        }))
    : [];
  const searchResults = query.length >= 2
    ? [...recordResults, ...pageResults].slice(0, 10)
    : [];
  const selectSearchResult = (result: GlobalSearchResult) => {
    router.push(result.href);
    setSearchQuery("");
    setRecordResults([]);
    setSearchError("");
    setIsSearchOpen(false);
    searchInputRef.current?.blur();
  };
  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsSearchOpen(false);
    } else if (event.key === "ArrowDown" && searchResults.length) {
      event.preventDefault();
      setActiveSearchIndex((index) => (index + 1) % searchResults.length);
    } else if (event.key === "ArrowUp" && searchResults.length) {
      event.preventDefault();
      setActiveSearchIndex((index) => (index - 1 + searchResults.length) % searchResults.length);
    } else if (event.key === "Enter" && searchResults[activeSearchIndex]) {
      event.preventDefault();
      selectSearchResult(searchResults[activeSearchIndex]);
    }
  };

  return (
    <>
      {user && user.mustChangePassword !== false && (
        <div
          role="alert"
          className="flex items-center justify-center gap-2 bg-amber-50 px-4 py-2 text-center text-sm text-amber-800"
        >
          <span>{t("Please change your password to secure your account.")}</span>
          <Link href="/profile#change-password" className="font-semibold underline">
            {t("Update password")}
          </Link>
        </div>
      )}
      <header className="h-16 bg-[#f4f6fa] border-b border-slate-200/90 px-6 flex items-center justify-between sticky top-0 z-50">
      {/* Left: Brand Logo & Title */}
      <div className="flex items-center gap-3">
      <button
        type="button"
        aria-label={t("Toggle navigation")}
        className="md:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-200"
        onClick={() => window.dispatchEvent(new Event("hrms-toggle-sidebar"))}
      >
        <LuMenu aria-hidden="true" />
      </button>
      <Link href="/dashboard" className="flex items-center gap-3 group">
        <div className="relative w-8 h-8 rounded-lg overflow-hidden shrink-0 shadow-2xs group-hover:opacity-95 transition">
          <Image
            src="/logo.svg"
            alt="EuitSols Logo"
            fill
            className="object-contain"
            priority
          />
        </div>
        <span className="font-bold text-slate-900 text-lg tracking-tight">
          EuitSols
        </span>
      </Link>
      </div>

      {/* Right: Search & User Profile */}
      <div className="flex items-center gap-3.5">
        {/* Search Input Bar */}
        <div ref={searchContainerRef} className="relative hidden sm:flex items-center">
          <div className="flex min-w-0 items-center gap-2.5 bg-white border border-slate-200/90 rounded-xl px-3.5 py-1.5 shadow-2xs hover:border-slate-300 focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-500/10 transition w-60 md:w-72">
            <LuSearch className="text-slate-400 text-base shrink-0" />
            <input
              ref={searchInputRef}
              type="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              placeholder={t("Search")}
              aria-label={t("Search")}
              value={searchQuery}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={isSearchOpen && searchQuery.trim().length >= 2}
              aria-controls="global-search-results"
              onFocus={() => setIsSearchOpen(true)}
              onKeyDown={handleSearchKeyDown}
              onChange={(event) => {
                const value = event.target.value;
                setSearchQuery(value);
                setRecordResults([]);
                setSearchError("");
                setIsSearchLoading(value.trim().length >= 2);
                setActiveSearchIndex(0);
                setIsSearchOpen(true);
              }}
              className="min-w-0 flex-1 select-text bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
            <kbd className="hidden md:inline-flex items-center text-[11px] font-semibold text-slate-500 bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 rounded shadow-2xs">
              Ctrl + K
            </kbd>
          </div>
          {isSearchOpen && searchQuery.trim() && (
            <div
              id="global-search-results"
              role="listbox"
              className="absolute right-0 top-full z-[60] mt-2 max-h-96 w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl"
            >
              {searchQuery.trim().length < 2 ? (
                <p className="px-3 py-2 text-xs text-slate-500">{t("Type at least 2 characters to search.")}</p>
              ) : (
                <>
                  {isSearchLoading && (
                    <p className="px-3 py-2 text-xs text-slate-500">{t("Searching records...")}</p>
                  )}
                  {searchError && (
                    <p role="alert" className="px-3 py-2 text-xs text-rose-600">{searchError}</p>
                  )}
                  {searchResults.map((result, index) => (
                    <button
                      key={`${result.type}-${result.id}`}
                      type="button"
                      role="option"
                      aria-selected={index === activeSearchIndex}
                      onMouseEnter={() => setActiveSearchIndex(index)}
                      onClick={() => selectSearchResult(result)}
                      className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                        index === activeSearchIndex ? "bg-sky-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <span className="mt-0.5 min-w-16 rounded-md bg-slate-100 px-2 py-1 text-center text-[10px] font-semibold capitalize text-slate-600">
                        {result.type}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-slate-800">
                          {result.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                          {result.description}
                        </span>
                      </span>
                    </button>
                  ))}
                  {!isSearchLoading && !searchResults.length && !searchError && (
                    <p className="px-3 py-3 text-xs text-slate-500">{t("No matching records or pages.")}</p>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* User Profile Dropdown Pill */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            type="button"
            aria-label={t("User menu")}
            aria-expanded={isDropdownOpen}
            aria-haspopup="true"
            className="flex items-center gap-3 bg-white border border-slate-200/90 rounded-xl px-3 py-1.5 hover:bg-slate-50 transition shadow-2xs cursor-pointer text-left"
          >
            <div className="w-8 h-8 rounded-full bg-sky-50 text-sky-600 font-bold text-xs flex items-center justify-center border border-sky-100 shrink-0">
              {initials}
            </div>
            <div className="hidden md:block">
              <p className="text-xs font-semibold text-slate-900 leading-tight truncate max-w-[120px]">
                {displayName}
              </p>
              <p className="text-[11px] text-slate-500 font-medium leading-none mt-0.5">
                {displayRole}
              </p>
            </div>
            <LuChevronDown
              className={`text-slate-400 text-sm transition-transform duration-200 ${
                isDropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* User Dropdown Menu */}
          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl py-1.5 z-50 animate-fade">
              <div className="px-4 py-2.5 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {displayName}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {user?.email || "user@hrms.com"}
                </p>
              </div>

              <div className="py-1">
                <Link
                  href="/profile"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  <LuUser className="text-slate-400 text-sm" />
                  {t("My Profile")}
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  <LuSettings className="text-slate-400 text-sm" />
                  {t("Account Settings")}
                </Link>
              </div>

              <div className="border-t border-slate-100 my-1"></div>

              <button
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50/70 transition text-left"
              >
                <LuLogOut className="text-rose-500 text-sm" />
                {t("Log out")}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
    </>
  );
}
