"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { administrationApi } from "@/services/api";
import type { AdministrationRecord } from "@/types";
import { formatDateTime } from "@/utils/format";
import { Activity } from "lucide-react";

export default function AdministrationHistoryPage() {
  const [records, setRecords] = useState<AdministrationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    administrationApi.list().then((r) => setRecords(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell title="Administration History">
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Activity className="h-4 w-4" />
          Complete record of all medication administration events.
        </div>
        <Card className="p-0 overflow-hidden">
          {loading ? (
            <div className="flex justify-center py-12"><div className="animate-spin h-6 w-6 rounded-full border-4 border-blue-600 border-t-transparent" /></div>
          ) : records.length === 0 ? (
            <p className="text-center py-12 text-gray-400">No administration records found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {["Time", "Patient ID", "Medication", "Dosage", "Route", "Status", "Nurse"].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {records.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-xs text-gray-600">{formatDateTime(r.administered_at)}</td>
                      <td className="px-4 py-3 font-mono text-xs">{r.patient_id.slice(0, 8)}…</td>
                      <td className="px-4 py-3 font-mono text-xs">{r.medication_id.slice(0, 8)}…</td>
                      <td className="px-4 py-3">{r.dosage_given}</td>
                      <td className="px-4 py-3 capitalize">{r.route_given}</td>
                      <td className="px-4 py-3">
                        <Badge variant={r.status === "administered" ? "success" : r.status === "not_administered" ? "warning" : "neutral"}>
                          {r.status.replace("_", " ")}
                        </Badge>
                        {r.not_administered_reason && (
                          <p className="text-xs text-gray-500 mt-0.5">{r.not_administered_reason.replace("_", " ")}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{r.nurse_id.slice(0, 8)}…</td>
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
