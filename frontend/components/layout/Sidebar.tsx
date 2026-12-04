"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/utils/cn";
import {
  LayoutDashboard, Users, UserPlus, FileText, Package,
  Scan, ShieldCheck, ClipboardList, Bell, BookOpen,
  Settings, LogOut, Activity, Fingerprint, Stethoscope,
  ChevronRight,
} from "lucide-react";
import type { UserRole } from "@/types";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

// Sidebar nav version: 2
const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin", "doctor", "nurse", "pharmacist"],
  },
  {
    label: "Patients",
    href: "/dashboard/patients",
    icon: <Users className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin", "doctor", "nurse"],
  },
  {
    label: "Register Patient",
    href: "/dashboard/patients/register",
    icon: <UserPlus className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin"],
  },
  {
    label: "Scan Patient QR",
    href: "/dashboard/patients/scan",
    icon: <Scan className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin", "doctor", "nurse", "pharmacist"],
  },
  {
    label: "Find by Face",
    href: "/dashboard/patients/face-search",
    icon: <Fingerprint className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin", "doctor", "nurse", "pharmacist"],
  },
  {
    label: "Prescriptions",
    href: "/dashboard/prescriptions",
    icon: <FileText className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin", "doctor", "nurse"],
  },
  {
    label: "Biometric Verification",
    href: "/dashboard/biometric",
    icon: <Fingerprint className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin", "nurse"],
  },
  {
    label: "Scan Medication",
    href: "/dashboard/verification/scan",
    icon: <Scan className="h-4 w-4" />,
    roles: ["super_admin", "nurse", "pharmacist"],
  },
  {
    label: "Three-Way Verify",
    href: "/dashboard/verification",
    icon: <ShieldCheck className="h-4 w-4" />,
    roles: ["super_admin", "nurse"],
  },
  {
    label: "Administration History",
    href: "/dashboard/administration",
    icon: <Activity className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin", "doctor", "nurse"],
  },
  {
    label: "Safety Alerts",
    href: "/dashboard/alerts",
    icon: <Bell className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin", "doctor", "nurse"],
  },
  {
    label: "Audit Logs",
    href: "/dashboard/audit",
    icon: <BookOpen className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin"],
  },
  {
    label: "User Management",
    href: "/dashboard/users",
    icon: <Stethoscope className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin"],
  },
  {
    label: "Settings",
    href: "/dashboard/settings",
    icon: <Settings className="h-4 w-4" />,
    roles: ["super_admin", "hospital_admin"],
  },
];

export function Sidebar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  const visibleItems = NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.role)
  );

  return (
    <aside className="flex h-full w-64 flex-col bg-slate-900 text-white">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-700">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
          <ShieldCheck className="h-5 w-5 text-white" />
        </div>
        <div>
          <div className="text-sm font-bold text-white">BioRx-Verify</div>
          <div className="text-xs text-slate-400">Medication Safety</div>
        </div>
      </div>

      {/* User info */}
      {user && (
        <div className="px-4 py-3 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500 text-xs font-bold">
              {user.full_name.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-white">
                {user.full_name.replace("[DEMO] ", "")}
              </p>
              <p className="text-xs text-slate-400 capitalize">
                {user.role.replace("_", " ")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {visibleItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
            >
              {item.icon}
              <span className="flex-1">{item.label}</span>
              {isActive && <ChevronRight className="h-3.5 w-3.5" />}
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="border-t border-slate-700 p-3">
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </aside>
  );
}
