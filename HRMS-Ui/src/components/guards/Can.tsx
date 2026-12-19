"use client";

import { useAuth } from "@/hooks/useAuth";
import { PermissionKey } from "@/types/role.types";

export default function Can({
  roles,
  permission,
  children,
}: {
  roles?: string[];
  permission?: PermissionKey;
  children: React.ReactNode;
}) {
  const { role, permissions } = useAuth();

  if (roles && !roles.includes(role)) {
    return null;
  }

  if (permission && !permissions[permission]) {
    return null;
  }

  return <>{children}</>;
}
