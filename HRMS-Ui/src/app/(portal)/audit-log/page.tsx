import { Metadata } from "next";
import RoleGuard from "@/components/guards/RoleGuard";
import AuditLogViewer from "@/components/modules/admin/AuditLogViewer";

export const instant = false;

export const metadata: Metadata = {
  title: "Audit Log | EuITSols HRMS",
};

export default function AuditLogPage() {
  return (
    <RoleGuard allowedRoles={["Admin"]}>
      <AuditLogViewer />
    </RoleGuard>
  );
}
