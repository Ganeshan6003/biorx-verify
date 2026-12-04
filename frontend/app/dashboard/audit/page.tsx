"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { auditApi } from "@/services/api";
import type { AuditLog } from "@/types";
import { formatDateTime } from "@/utils/format";
import { BookOpen, Search } from "lucide-react";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchLogs = (a?: string) => {
    setLoading(true);
    auditApi.list({ action: a, limit: 100 })
      .then((r) => setLogs(r.data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { fetchLogs(); }, []);

  return (
    <DashboardShell title="Audit Logs">
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <BookOpen className="h-4 w-4" />
          Append-only audit trail. Logs cannot be modified or deleted.
        </div>

        <form className="flex gap-2 max-w-sm" onSubmit={(e) => { e.preventDefault(); fetchLogs(action); }}>
          <Input placeholder="Filter by action…" value={action} onChange={(e) => setAction(e.target.value)} leftIcon={<Search className="h-4 w-4" />} />
          <Button type="submit" variant="outline">Filter</Button>
        </form>

        <Card className="p-0 overflow-hidden">
          {loading ? (
            <div className="flex justify-center py-12"><div className="animate-spin h-6 w-6 rounded-full border-4 border-blue-600 border-t-transparent" /></div>
          ) : logs.length === 0 ? (
            <p className="text-center py-12 text-gray-400">No audit logs found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {["Timestamp", "Action", "Outcome", "Role", "Patient", "Failure Reason"].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-blue-700">{log.action}</td>
                      <td className="px-4 py-3">
                        <Badge variant={log.outcome === "success" ? "success" : log.outcome === "failure" ? "danger" : "warning"}>
                          {log.outcome}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs capitalize">{log.user_role?.replace("_", " ") ?? "—"}</td>
                      <td className="px-4 py-3 font-mono text-xs">{log.patient_id ? log.patient_id.slice(0, 8) + "…" : "—"}</td>
                      <td className="px-4 py-3 text-xs text-gray-500 max-w-xs truncate">{log.failure_reason ?? "—"}</td>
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
