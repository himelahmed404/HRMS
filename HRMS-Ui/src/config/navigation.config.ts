import {
  LuLayoutGrid,
  LuUser,
  LuUsers,
  LuCalendarCheck,
  LuBadgeDollarSign,
  LuPlaneTakeoff,
  LuSlidersHorizontal,
  LuSettings,
  LuCircleHelp,
  LuListTodo,
  LuReceipt,
  LuCalendarPlus,
  LuDoorOpen,
  LuShieldCheck,
  LuBuilding2,
  LuHistory,
  LuFileText,
  LuClock,
  LuTrash2,
  LuLaptop,
} from "react-icons/lu";
import type { AppRole } from "@/types/auth.types";

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles: AppRole[] | ["*"];
  sectionTitle?: string;
  permission?: string;
  badge?: number | string;
}

export interface NavSection {
  sectionTitle?: string;
  items: NavItem[];
}

export const ROLE_OVERVIEW_MENUS: Record<AppRole, NavItem[]> = {
  HR: [
    { title: "Dashboard", href: "/dashboard", icon: LuLayoutGrid, allowedRoles: ["HR"], sectionTitle: "Overview" },
    { title: "Employees", href: "/employees", icon: LuUser, allowedRoles: ["HR"], permission: "readEmployeeList", sectionTitle: "People" },
    { title: "Review queue", href: "/review-queue", icon: LuSlidersHorizontal, allowedRoles: ["HR"], sectionTitle: "Operations" },
    { title: "Attendance", href: "/attendance", icon: LuCalendarCheck, allowedRoles: ["HR"], sectionTitle: "Operations" },
    { title: "Leave management", href: "/leave-policy", icon: LuCalendarCheck, allowedRoles: ["HR"], permission: "manageLeaveBalance", sectionTitle: "Operations" },
    { title: "Payroll", href: "/payroll", icon: LuBadgeDollarSign, allowedRoles: ["HR"], sectionTitle: "Operations" },
    { title: "Offboarding", href: "/offboarding", icon: LuPlaneTakeoff, allowedRoles: ["HR"], sectionTitle: "Operations" },
    { title: "Reports", href: "/reports", icon: LuFileText, allowedRoles: ["HR"], sectionTitle: "Reports" },
  ],
  Employee: [
    { title: "Dashboard", href: "/dashboard", icon: LuLayoutGrid, allowedRoles: ["Employee"], sectionTitle: "Overview" },
    { title: "Task List", href: "/tasks", icon: LuListTodo, allowedRoles: ["Employee"], badge: 12, sectionTitle: "My work" },
    { title: "Attendance", href: "/attendance", icon: LuCalendarCheck, allowedRoles: ["Employee"], sectionTitle: "My work" },
    { title: "Leave Request", href: "/leave-request", icon: LuCalendarPlus, allowedRoles: ["Employee"], sectionTitle: "My work" },
    { title: "Payslip", href: "/payslip", icon: LuReceipt, allowedRoles: ["Employee"], sectionTitle: "My work" },
    { title: "Resignation", href: "/resignation", icon: LuDoorOpen, allowedRoles: ["Employee"], sectionTitle: "My work" },
  ],
  Admin: [
    { title: "Dashboard", href: "/dashboard", icon: LuLayoutGrid, allowedRoles: ["Admin"], sectionTitle: "Overview" },
    { title: "User management", href: "/employees", icon: LuUsers, allowedRoles: ["Admin"], permission: "readEmployeeList", sectionTitle: "People & access" },
    { title: "Roles & permissions", href: "/roles", icon: LuShieldCheck, allowedRoles: ["Admin"], permission: "readRoleList", sectionTitle: "People & access" },
    { title: "Organization", href: "/departments", icon: LuBuilding2, allowedRoles: ["Admin"], permission: "readDepartmentList", sectionTitle: "Organization" },
    { title: "Work schedules", href: "/shifts", icon: LuClock, allowedRoles: ["Admin"], permission: "readShift", sectionTitle: "Organization" },
    { title: "Holiday calendar", href: "/holidays", icon: LuCalendarCheck, allowedRoles: ["Admin"], permission: "readHolidayList", sectionTitle: "Organization" },
    { title: "Company assets", href: "/assets", icon: LuLaptop, allowedRoles: ["Admin"], permission: "readAssetList", sectionTitle: "Organization" },
    { title: "Leave management", href: "/leave-policy", icon: LuCalendarCheck, allowedRoles: ["Admin"], permission: "manageLeaveBalance", sectionTitle: "Organization" },
    { title: "Review queue", href: "/review-queue", icon: LuSlidersHorizontal, allowedRoles: ["Admin"], sectionTitle: "Administration" },
    { title: "Payroll", href: "/payroll", icon: LuBadgeDollarSign, allowedRoles: ["Admin"], sectionTitle: "Administration" },
    { title: "Recycle bin", href: "/admin/recycle-bin", icon: LuTrash2, allowedRoles: ["Admin"], sectionTitle: "Administration" },
    { title: "Audit log", href: "/audit-log", icon: LuHistory, allowedRoles: ["Admin"], sectionTitle: "Administration" },
    { title: "System Settings", href: "/system-settings", icon: LuSlidersHorizontal, allowedRoles: ["Admin"], sectionTitle: "Administration" },
  ],
};

export const ACCOUNT_MENU: NavItem[] = [
  { title: "Profile", href: "/profile", icon: LuUser, allowedRoles: ["*"] },
  { title: "Settings", href: "/settings", icon: LuSettings, allowedRoles: ["*"] },
];

export const SUPPORT_MENU: NavItem[] = [
  { title: "Help center", href: "/help-center", icon: LuCircleHelp, allowedRoles: ["*"] },
];
