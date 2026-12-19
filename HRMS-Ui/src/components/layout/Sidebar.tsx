"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ROLE_OVERVIEW_MENUS,
  ACCOUNT_MENU,
  SUPPORT_MENU,
} from "@/config/navigation.config";
import type { NavItem, NavSection } from "@/config/navigation.config";
import { useAuth } from "@/hooks/useAuth";
import { useTasks } from "@/context/TaskContext";
import { signOut } from "@/lib/auth";
import type { AppRole } from "@/types/auth.types";
import { LuPanelLeftClose, LuLogOut, LuX } from "react-icons/lu";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import reviewQueueService, {
  REVIEW_QUEUE_CHANGED_EVENT,
  REVIEW_QUEUE_SEEN_EVENT,
} from "@/services/reviewQueue.service";

export default function Sidebar() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const { role, permissions, loading } = useAuth();
  const { activeCount } = useTasks();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
  const [unseenPendingReviewIds, setUnseenPendingReviewIds] = useState<Set<string>>(new Set());
  const queueIsOpenRef = useRef(false);

  useEffect(() => {
    const toggleMobileSidebar = () => setIsMobileOpen((open) => !open);
    window.addEventListener("hrms-toggle-sidebar", toggleMobileSidebar);
    return () => window.removeEventListener("hrms-toggle-sidebar", toggleMobileSidebar);
  }, []);

  useEffect(() => {
    queueIsOpenRef.current = pathname === "/review-queue";
    if (queueIsOpenRef.current) {
      window.dispatchEvent(new Event(REVIEW_QUEUE_SEEN_EVENT));
    }
  }, [pathname]);

  // Determine active workspace category strictly among the 3 system roles
  const roleCategory: AppRole =
    role === "Admin"
      ? "Admin"
      : role === "HR"
      ? "HR"
      : "Employee";

  const workspaceTitle = `${roleCategory} ${t("Workspace")}`;
  const isSystemRole = role === "Admin" || role === "HR" || role === "Employee";
  const overviewItems: NavItem[] = isSystemRole
    ? ROLE_OVERVIEW_MENUS[roleCategory].filter(
        (item) =>
          item.href === "/dashboard" ||
          !item.permission ||
          permissions[item.permission],
      )
    : Array.from(
        new Map(
          Object.values(ROLE_OVERVIEW_MENUS)
            .flat()
            .filter((item) => item.href === "/dashboard" || (
              item.permission && permissions[item.permission]
            ))
            .map((item) => [item.href, item])
        ).values()
      );
  const hasReviewQueueLink = overviewItems.some(
    (item) => item.href === "/review-queue",
  );
  const overviewSections = overviewItems.reduce<NavSection[]>((sections, item) => {
    const sectionTitle = item.sectionTitle || "Overview";
    let section = sections.find((candidate) => candidate.sectionTitle === sectionTitle);
    if (!section) {
      section = { sectionTitle, items: [] };
      sections.push(section);
    }
    section.items.push(item);
    return sections;
  }, []);

  useEffect(() => {
    if (!hasReviewQueueLink) return;

    let active = true;
    let timeoutId: number | undefined;
    let hasInitialSnapshot = false;
    let hasLoggedError = false;
    let knownPendingIds = new Set<string>();

    const checkPendingReviews = async () => {
      try {
        const response = await reviewQueueService.getAll();
        if (!active) return;

        const items = Array.isArray(response.data) ? response.data : [];
        const newItems = hasInitialSnapshot
          ? items.filter((item) => !knownPendingIds.has(`${item.type}:${item.id}`))
          : [];
        const currentIds = new Set(items.map((item) => `${item.type}:${item.id}`));

        knownPendingIds = currentIds;
        hasInitialSnapshot = true;
        hasLoggedError = false;
        setPendingReviewCount(items.length);
        setUnseenPendingReviewIds((current) => {
          const next = new Set([...current].filter((id) => currentIds.has(id)));
          if (!queueIsOpenRef.current) {
            newItems.forEach((item) => next.add(`${item.type}:${item.id}`));
          }
          return next;
        });

        if ("Notification" in window && Notification.permission === "granted") {
          newItems.forEach((item) => {
            try {
              const notification = new Notification(t("New review request"), {
                body: `${item.requesterName || t("Employee")}: ${t(item.title)}`,
                icon: "/logo.svg",
                tag: `review-${item.type}-${item.id}`,
              });
              notification.onclick = () => {
                window.focus();
                router.push("/review-queue");
                notification.close();
              };
            } catch (error) {
              console.error("Failed to display a browser notification for a review item.", error);
            }
          });
        }
      } catch (error) {
        if (active && !hasLoggedError) {
          console.error("Failed to check for new review queue items.", error);
          hasLoggedError = true;
        }
      }

      if (active) {
        timeoutId = window.setTimeout(() => {
          void checkPendingReviews();
        }, 30_000);
      }
    };

    const markQueueSeen = () => setUnseenPendingReviewIds(new Set());
    const refreshQueueCount = () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      timeoutId = undefined;
      void checkPendingReviews();
    };

    window.addEventListener(REVIEW_QUEUE_SEEN_EVENT, markQueueSeen);
    window.addEventListener(REVIEW_QUEUE_CHANGED_EVENT, refreshQueueCount);
    void checkPendingReviews();
    return () => {
      active = false;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      window.removeEventListener(REVIEW_QUEUE_SEEN_EVENT, markQueueSeen);
      window.removeEventListener(REVIEW_QUEUE_CHANGED_EVENT, refreshQueueCount);
    };
  }, [hasReviewQueueLink, router, t]);

  const handleLogout = async () => {
    try {
      await signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      router.replace("/login");
    }
  };

  const renderNavLinks = (items: NavItem[]) => {
    return items.map((item) => {
      const Icon = item.icon;
      const isActive =
        item.href === "/dashboard"
          ? pathname === "/dashboard"
          : pathname.startsWith(item.href);

      // Determine dynamic badge count (if item is tasks, use activeCount from TaskContext)
      const badgeCount =
        item.href === "/tasks" ? activeCount : item.badge;
      const hasPendingReviews =
        item.href === "/review-queue" && pendingReviewCount > 0;
      const hasUnseenReviews =
        item.href === "/review-queue" && unseenPendingReviewIds.size > 0;

      return (
        <Link
          key={item.title + item.href}
          href={item.href}
          onClick={() => {
            setIsMobileOpen(false);
            if (item.href === "/review-queue") {
              window.dispatchEvent(new Event(REVIEW_QUEUE_SEEN_EVENT));
            }
          }}
          className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group relative ${
            isActive
              ? "bg-[#0084f4] text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
          }`}
          title={
            isCollapsed && hasPendingReviews
              ? `${t(item.title)} (${pendingReviewCount})`
              : isCollapsed && badgeCount !== undefined
              ? `${t(item.title)} (${badgeCount} ${t("active")})`
              : t(item.title)
          }
        >
          <div className="relative shrink-0 flex items-center justify-center">
            <Icon className={`text-lg ${isActive ? "text-white" : "text-slate-500"}`} />
            {isCollapsed && hasPendingReviews && (
              <span
                className="absolute -top-1 -right-1 inline-flex h-2.5 w-2.5"
                role="status"
                aria-label={`${pendingReviewCount} ${t("Pending review items")}`}
              >
                {hasUnseenReviews && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                    hasUnseenReviews ? "bg-rose-500" : "bg-amber-400"
                  }`}
                />
              </span>
            )}
            {isCollapsed && badgeCount !== undefined && Number(badgeCount) > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[#0084f4] text-white text-[10px] font-bold flex items-center justify-center shadow-2xs border border-white">
                {badgeCount}
              </span>
            )}
          </div>

          {!isCollapsed && (
            <>
              <span className="truncate flex-1">{t(item.title)}</span>
              {hasPendingReviews && (
                <span
                  className="relative ml-auto inline-flex h-2.5 w-2.5"
                  role="status"
                  aria-label={`${pendingReviewCount} ${t("Pending review items")}`}
                >
                  {hasUnseenReviews && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                      hasUnseenReviews ? "bg-rose-500" : "bg-amber-400"
                    }`}
                  />
                </span>
              )}
              {badgeCount !== undefined && Number(badgeCount) > 0 && (
                <span
                  className={`ml-auto px-2 py-0.5 text-xs font-bold rounded-full transition-colors ${
                    isActive
                      ? "bg-white text-[#0084f4]"
                      : "bg-[#e0f2fe] text-[#0284c7] group-hover:bg-[#bae6fd]"
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </>
          )}
        </Link>
      );
    });
  };

  if (loading) {
    return <aside className="w-64 bg-[#f8fafc] border-r border-slate-200 h-[calc(100vh-4rem)] animate-pulse shrink-0" />;
  }

  return (
    <>
    {isMobileOpen && (
      <button
        type="button"
        aria-label={t("Close navigation")}
        className="fixed inset-0 top-16 z-40 bg-slate-950/30 md:hidden"
        onClick={() => setIsMobileOpen(false)}
      />
    )}
    <aside
      className={`${isMobileOpen ? "fixed left-0 top-16 z-50 flex w-64" : "hidden"} ${
        isCollapsed ? "md:w-20" : "md:w-64"
      } bg-[#f8fafc] text-slate-800 flex-col h-[calc(100vh-4rem)] border-r border-slate-200 shrink-0 md:sticky md:top-16 md:flex transition-all duration-300 select-none`}
    >
      {/* Top Header */}
      <div className="pt-6 pb-4 px-5 border-b border-slate-200/80 flex items-center justify-between">
        {!isCollapsed && (
          <h2 className="text-lg font-bold text-slate-900 tracking-tight leading-none">
            {workspaceTitle}
          </h2>
        )}
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? t("Expand sidebar") : t("Collapse sidebar")}
          className="text-slate-700 hover:text-slate-900 p-1.5 rounded-lg hover:bg-slate-200/60 transition ml-auto cursor-pointer"
          title={isCollapsed ? t("Expand sidebar") : t("Collapse sidebar")}
        >
          <LuPanelLeftClose className={`text-xl transition-transform ${isCollapsed ? "rotate-180" : ""}`} />
        </button>
        <button
          type="button"
          aria-label={t("Close navigation")}
          className="md:hidden rounded-lg p-1.5 text-slate-700 hover:bg-slate-200"
          onClick={() => setIsMobileOpen(false)}
        >
          <LuX aria-hidden="true" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-6 scrollbar-thin">
        {/* Role-specific workspace sections */}
        {overviewSections.map((section) => (
          <div key={section.sectionTitle} className="space-y-1">
            {!isCollapsed && (
              <p className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                {t(section.sectionTitle || "Overview")}
              </p>
            )}
            {renderNavLinks(section.items)}
          </div>
        ))}

        {/* ACCOUNT Section */}
        <div className="space-y-1">
          {!isCollapsed && (
            <p className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
              {t("Account")}
            </p>
          )}
          {renderNavLinks(
            ACCOUNT_MENU.filter(
              (item) => !item.permission || permissions[item.permission],
            ),
          )}
        </div>

        {/* SUPPORT Section */}
        <div className="space-y-1">
          {!isCollapsed && (
            <p className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
              {t("Support")}
            </p>
          )}
          {renderNavLinks(SUPPORT_MENU)}
        </div>
      </nav>

      {/* Bottom Log Out Section */}
      <div className="p-3.5 border-t border-slate-200/80">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#e11d48] hover:bg-rose-50/80 transition-colors cursor-pointer"
        >
          <LuLogOut className="text-lg shrink-0" />
          {!isCollapsed && <span>{t("Log out")}</span>}
        </button>
      </div>
    </aside>
    </>
  );
}
