"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getMe } from "@/lib/auth";
import type { AppRole } from "@/types/auth.types";

const routeAccessRules: Array<{
  path: string;
  permission?: string;
  roles?: AppRole[];
}> = [
  { path: "/employees", permission: "readEmployeeList" },
  { path: "/roles", permission: "readRoleList" },
  { path: "/departments", permission: "readDepartmentList" },
  { path: "/assets", permission: "readAssetList" },
  { path: "/holidays", permission: "readHolidayList" },
  { path: "/shifts", permission: "readShift" },
  { path: "/review-queue", roles: ["Admin", "HR"] },
  { path: "/offboarding", roles: ["Admin", "HR"] },
  { path: "/reports", roles: ["Admin", "HR"] },
  { path: "/admin/recycle-bin", roles: ["Admin"] },
  { path: "/audit-log", roles: ["Admin"] },
  { path: "/system-settings", roles: ["Admin"] },
];

export default function PortalAuthGuard({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter();
  const pathname = usePathname();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    let active = true;

    getMe()
      .then((session) => {
        if (!active) return;
        if (!session?.user) {
          router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
          return;
        }
        if (
          session.user.mustChangePassword !== false &&
          pathname !== "/profile"
        ) {
          router.replace("/profile#change-password");
          return;
        }

        const role = session.user.role || "Employee";
        const rule = routeAccessRules.find(({ path }) =>
          pathname === path || pathname.startsWith(`${path}/`)
        );
        if (
          rule &&
          (rule.roles && !rule.roles.includes(role as AppRole) ||
            rule.permission &&
              role !== "Admin" &&
              !session.user.permissions?.[rule.permission])
        ) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        if (active) {
          router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
        }
      })
      .finally(() => {
        if (active) {
          setIsChecking(false);
        }
      });

    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-slate-500">
        <div className="flex flex-col items-center gap-3">
          <span className="loading loading-spinner loading-md text-sky-600"></span>
          <p className="text-sm">Verifying session...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
