"use client";

import { useAuth } from "./useAuth";
import { PermissionKey } from "@/types/role.types";

export function usePermissions() {
  const { permissions } = useAuth();

  const hasPermission = (permission: PermissionKey): boolean => {
    return Boolean(permissions[permission]);
  };

  const hasAnyPermission = (perms: PermissionKey[]): boolean => {
    return perms.some((p) => Boolean(permissions[p]));
  };

  return {
    permissions,
    hasPermission,
    hasAnyPermission,
  };
}

export default usePermissions;
