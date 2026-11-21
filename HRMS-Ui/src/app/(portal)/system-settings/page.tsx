import { Metadata } from "next";
import RoleGuard from "@/components/guards/RoleGuard";
import SystemSettingsManager from "@/components/modules/admin/SystemSettingsManager";

export const metadata: Metadata = {
  title: "System Settings | EuITSols HRMS",
};

export default function SystemSettingsPage() {
  return (
    <RoleGuard allowedRoles={["Admin"]}>
      <SystemSettingsManager />
    </RoleGuard>
  );
}
