"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { dashboardApi } from "@/services/api";
import type { DashboardStats } from "@/types";
import {
  Users, FileText, Package, ShieldCheck, AlertTriangle,
  Activity, UserCheck, Stethoscope, TrendingUp,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { formatDateTime } from "@/utils/format";

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  sub?: string;
}

function StatCard({ label, value, icon, color, sub }: StatCardProps) {
  return (
    <Card className="flex items-center gap-4">
      <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
        <p className="text-sm text-gray-500">{label}</p>
        {sub && <p className="text-xs text-gray-400">{sub}</p>}
      </div>
    </Card>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([dashboardApi.stats(), dashboardApi.recentActivity()])
      .then(([s, a]) => {
        setStats(s.data);
        setActivities(a.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const verificationChartData = stats
    ? [
        { name: "Verified", value: stats.successful_verifications, fill: "#16a34a" },
        { name: "Failed", value: stats.failed_verifications, fill: "#dc2626" },
      ]
    : [];

  return (
    <DashboardShell title="Dashboard">
      <div className="space-y-6">
        {/* Stats grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Patients"
            value={stats?.total_patients ?? "—"}
            icon={<Users className="h-6 w-6 text-blue-600" />}
            color="bg-blue-50"
          />
          <StatCard
            label="Active Prescriptions"
            value={stats?.active_prescriptions ?? "—"}
            icon={<FileText className="h-6 w-6 text-purple-600" />}
            color="bg-purple-50"
          />
          <StatCard
            label="Medications in Stock"
            value={stats?.total_medications ?? "—"}
            icon={<Package className="h-6 w-6 text-orange-600" />}
            color="bg-orange-50"
          />
          <StatCard
            label="Unacked Alerts"
            value={stats?.unacknowledged_alerts ?? "—"}
            icon={<AlertTriangle className="h-6 w-6 text-red-600" />}
            color="bg-red-50"
            sub="Require attention"
          />
        </div>

        {/* Staff row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Doctors"
            value={stats?.total_doctors ?? "—"}
            icon={<Stethoscope className="h-5 w-5 text-teal-600" />}
            color="bg-teal-50"
          />
          <StatCard
            label="Nurses"
            value={stats?.total_nurses ?? "—"}
            icon={<UserCheck className="h-5 w-5 text-green-600" />}
            color="bg-green-50"
          />
          <StatCard
            label="Pharmacists"
            value={stats?.total_pharmacists ?? "—"}
            icon={<Activity className="h-5 w-5 text-indigo-600" />}
            color="bg-indigo-50"
          />
        </div>

        {/* Charts + recent activity */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Verification chart */}
          <Card>
            <CardHeader>
              <CardTitle>Verification Summary</CardTitle>
            </CardHeader>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={verificationChartData}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {verificationChartData.map((entry) => (
                      <rect key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 flex gap-6">
              <div className="flex items-center gap-2 text-sm">
                <div className="h-3 w-3 rounded-sm bg-green-600" />
                <span className="text-gray-600">
                  Verified ({stats?.successful_verifications ?? 0})
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <div className="h-3 w-3 rounded-sm bg-red-600" />
                <span className="text-gray-600">
                  Failed ({stats?.failed_verifications ?? 0})
                </span>
              </div>
            </div>
          </Card>

          {/* Recent activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <div className="space-y-3 max-h-72 overflow-y-auto">
              {activities.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">No recent activity</p>
              ) : (
                activities.slice(0, 10).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start justify-between gap-3 py-2 border-b border-gray-50 last:border-0"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">
                        {a.action}
                      </p>
                      <p className="text-xs text-gray-400">
                        {a.user_role && (
                          <span className="capitalize">{a.user_role.replace("_", " ")}</span>
                        )}
                        {a.created_at && ` · ${formatDateTime(a.created_at)}`}
                      </p>
                    </div>
                    <Badge variant={a.outcome === "success" ? "success" : "danger"}>
                      {a.outcome}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Quick actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Register Patient", href: "/dashboard/patients/register", color: "bg-blue-600" },
              { label: "Create Prescription", href: "/dashboard/prescriptions/new", color: "bg-purple-600" },
              { label: "Add Medication", href: "/dashboard/medications/new", color: "bg-orange-600" },
              { label: "Three-Way Verify", href: "/dashboard/verification", color: "bg-green-600" },
            ].map((action) => (
              <a
                key={action.label}
                href={action.href}
                className={`flex items-center justify-center rounded-lg px-4 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 ${action.color}`}
              >
                {action.label}
              </a>
            ))}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
