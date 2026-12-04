"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { prescriptionApi } from "@/services/api";
import { prescriptionService } from "@/services/dataService";
import type { Prescription } from "@/types";
import { formatDate } from "@/utils/format";
import { Plus, Eye } from "lucide-react";

const statusVariant: Record<string, "success" | "danger" | "warning" | "neutral"> = {
  active: "success",
  discontinued: "danger",
  cancelled: "danger",
  expired: "danger",
  completed: "neutral",
  pending_approval: "warning",
};

export default function PrescriptionsPage() {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    prescriptionService.list({ status: "active" })
      .then((data) => setPrescriptions(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell title="Prescription Management">
      <div className="space-y-5">
        <div className="flex justify-end">
          <Link href="/dashboard/prescriptions/new">
            <Button><Plus className="h-4 w-4" />New Prescription</Button>
          </Link>
        </div>
        <Card className="p-0 overflow-hidden">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin h-6 w-6 rounded-full border-4 border-blue-600 border-t-transparent" />
            </div>
          ) : prescriptions.length === 0 ? (
            <p className="text-center py-12 text-gray-400">No prescriptions found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {["Rx Number", "Patient ID", "Start", "End", "Status", "Items", "Actions"].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {prescriptions.map((rx) => (
                    <tr key={rx.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-xs text-blue-700">{rx.prescription_number}</td>
                      <td className="px-4 py-3 font-mono text-xs">{rx.patient_id.slice(0, 8)}…</td>
                      <td className="px-4 py-3 text-gray-600">{formatDate(rx.start_date)}</td>
                      <td className="px-4 py-3 text-gray-600">{rx.end_date ? formatDate(rx.end_date) : "—"}</td>
                      <td className="px-4 py-3">
                        <Badge variant={statusVariant[rx.status] ?? "neutral"}>{rx.status}</Badge>
                      </td>
                      <td className="px-4 py-3">{rx.items.length}</td>
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/prescriptions/${rx.id}`}>
                          <Button variant="ghost" size="sm"><Eye className="h-3.5 w-3.5" />View</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}
