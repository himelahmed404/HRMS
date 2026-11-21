import { Metadata } from "next";
import RoleGuard from "@/components/guards/RoleGuard";
import RecycleBinManager from "@/components/modules/admin/RecycleBinManager";

export const metadata: Metadata = {
  title: "Recycle Bin | EuITSols HRMS",
};

export default function RecycleBinPage() {
  return (
    <RoleGuard allowedRoles={["Admin"]}>
      <RecycleBinManager />
    </RoleGuard>
  );
}
