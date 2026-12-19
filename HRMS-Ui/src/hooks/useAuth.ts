"use client";

import { useEffect, useState, useCallback } from "react";
import { getMe } from "@/lib/auth";
import { AuthUser } from "@/types/auth.types";

/**
 * Normalizes any role string to strictly one of the 3 system roles:
 * "Admin" | "HR" | "Employee"
 */
export function normalizeRole(role?: string | null): string {
  if (!role) return "Employee";
  const clean = role.trim().toLowerCase();
  if (clean === "admin" || clean === "super admin" || clean === "superadmin") return "Admin";
  if (clean === "hr" || clean === "hrmanager" || clean === "hr manager") return "HR";
  if (clean === "employee" || clean === "employe" || clean === "staff") return "Employee";
  return role.trim();
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [roleName, setRoleName] = useState("Employee");
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    try {
      const session = await getMe();
      if (session?.user) {
        const rawRole = (session.user.role || "Employee").toString().trim();
        const resolvedRole = normalizeRole(rawRole);
        setRoleName(resolvedRole);
        setPermissions(session.user.permissions || {});
        setUser({ ...session.user, role: resolvedRole });
      } else {
        setUser(null);
        setRoleName("Employee");
        setPermissions({});
      }
    } catch {
      setUser(null);
      setRoleName("Employee");
      setPermissions({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchUser);
  }, [fetchUser]);

  const isAdmin = roleName === "Admin";
  const isHR = roleName === "HR";
  const isEmployee = roleName === "Employee";

  return {
    user,
    role: roleName,
    permissions,
    isAdmin,
    isSuperAdmin: isAdmin, // Backward compatibility alias
    isHR,
    isEmployee,
    loading,
    refresh: fetchUser,
  };
}

export default useAuth;
