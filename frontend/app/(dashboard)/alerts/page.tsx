"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { alertApi } from "@/services/api";
import type { SafetyAlert } from "@/types";
import { formatDateTime } from "@/utils/format";
import { Bell, CheckCircle, AlertTriangle, XCircle } from "lucide-react";
import { toast } from "sonner";

const levelIcon: Record<string, React.ReactNode> = {
  green:  <CheckCircle className="h-5 w-5 text-green-600" />,
  yellow: <AlertTriangle className="h-5 w-5 text-yellow-600" />,
  red:    <XCircle className="h-5 w-5 text-red-600" />,
};

const levelBg: Record<string, string> = {
  green:  "bg-green-50 border-green-200",
  yellow: "bg-yellow-50 border-yellow-200",
  red:    "bg-red-50 border-red-200",
};

export default function SafetyAlertsPage() {
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [showAck, setShowAck] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchAlerts = () => {
    alertApi.list({ acknowledged: showAck ? undefined : false })
      .then((r) => setAlerts(r.data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { fetchAlerts(); }, [showAck]);

  const acknowledge = async (id: string) => {
    try {
      await alertApi.acknowledge(id, "Acknowledged by authorized staff");
      toast.success("Alert acknowledged.");
      fetchAlerts();
    } catch { toast.error("Failed to acknowledge."); }
  };

  return (
    <DashboardShell title="Safety Alerts">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Bell className="h-4 w-4" />
            {alerts.filter((a) => !a.acknowledged).length} unacknowledged alerts
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowAck(!showAck)}>
            {showAck ? "Hide Acknowledged" : "Show All"}
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><div className="animate-spin h-6 w-6 rounded-full border-4 border-blue-600 border-t-transparent" /></div>
        ) : alerts.length === 0 ? (
          <Card><p className="text-center text-gray-400 py-8">No active safety alerts.</p></Card>
        ) : (
          <div className="space-y-3">
            {alerts.map((a) => (
              <div key={a.id} className={`flex items-start justify-between gap-4 rounded-xl border p-4 ${levelBg[a.alert_level] ?? "bg-gray-50 border-gray-200"}`}>
                <div className="flex items-start gap-3">
                  {levelIcon[a.alert_level]}
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{a.message}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {a.alert_type.replace("_", " ")} · {formatDateTime(a.created_at)}
                    </p>
                    {a.acknowledged && (
                      <Badge variant="neutral" className="mt-1">Acknowledged</Badge>
                    )}
                  </div>
                </div>
                {!a.acknowledged && (
                  <Button size="sm" variant="outline" onClick={() => acknowledge(a.id)}>
                    <CheckCircle className="h-3.5 w-3.5" />
                    Acknowledge
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
