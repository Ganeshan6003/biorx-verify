"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { prescriptionApi } from "@/services/api";
import type { Prescription } from "@/types";
import { formatDate } from "@/utils/format";
import { toast } from "sonner";

export default function PrescriptionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [rx, setRx] = useState<Prescription | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDiscontinue, setShowDiscontinue] = useState(false);
  const [reason, setReason] = useState("");
  const [discontinuing, setDiscontinuing] = useState(false);

  useEffect(() => {
    if (!id) return;
    prescriptionApi.get(id)
      .then((r) => setRx(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleDiscontinue = async () => {
    if (!reason.trim() || !id) return;
    setDiscontinuing(true);
    try {
      await prescriptionApi.discontinue(id, reason);
      toast.success("Prescription discontinued.");
      setShowDiscontinue(false);
      router.push("/dashboard/prescriptions");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? "Failed.");
    } finally {
      setDiscontinuing(false);
    }
  };

  const statusVariant: Record<string, "success" | "danger" | "warning" | "neutral"> = {
    active: "success", discontinued: "danger", cancelled: "danger",
    expired: "danger", completed: "neutral", pending_approval: "warning",
  };

  if (loading) {
    return (
      <DashboardShell title="Prescription">
        <div className="flex justify-center py-20">
          <div className="animate-spin h-8 w-8 rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      </DashboardShell>
    );
  }

  if (!rx) {
    return (
      <DashboardShell title="Prescription">
        <Alert level="error">Prescription not found.</Alert>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title="Prescription Detail">
      <div className="max-w-3xl mx-auto space-y-5">
        <Card>
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <p className="text-xs text-gray-400 font-mono">{rx.prescription_number}</p>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">{rx.diagnosis ?? "No diagnosis recorded"}</h2>
              <div className="flex gap-3 mt-2 flex-wrap text-sm text-gray-600">
                <span><strong>Start:</strong> {formatDate(rx.start_date)}</span>
                {rx.end_date && <span><strong>End:</strong> {formatDate(rx.end_date)}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={statusVariant[rx.status] ?? "neutral"} className="text-sm px-3 py-1">
                {rx.status}
              </Badge>
              {rx.status === "active" && (
                <Button variant="destructive" size="sm" onClick={() => setShowDiscontinue(true)}>
                  Discontinue
                </Button>
              )}
            </div>
          </div>
          {rx.notes && (
            <p className="mt-3 text-sm text-gray-600 bg-gray-50 rounded-lg p-3">{rx.notes}</p>
          )}
        </Card>

        {/* Prescription Items */}
        <Card>
          <h3 className="font-semibold text-slate-900 mb-4">Medication Items ({rx.items.length})</h3>
          {rx.items.length === 0 ? (
            <p className="text-sm text-gray-400">No items.</p>
          ) : (
            <div className="space-y-3">
              {rx.items.map((item) => (
                <div key={item.id} className="rounded-lg border border-gray-100 bg-gray-50 p-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{item.medication_name}</p>
                      {item.generic_name && item.generic_name !== item.medication_name && (
                        <p className="text-xs text-gray-500">Generic: {item.generic_name}</p>
                      )}
                    </div>
                    <Badge variant={item.is_active ? "success" : "neutral"}>
                      {item.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                    <div><span className="text-gray-400">Dosage:</span> {item.dosage}</div>
                    <div><span className="text-gray-400">Strength:</span> {item.strength}</div>
                    <div><span className="text-gray-400">Route:</span> <span className="capitalize">{item.route}</span></div>
                    <div><span className="text-gray-400">Frequency:</span> {item.frequency}</div>
                    {item.duration_days && <div><span className="text-gray-400">Duration:</span> {item.duration_days} days</div>}
                    {item.quantity && <div><span className="text-gray-400">Quantity:</span> {item.quantity}</div>}
                  </div>
                  {item.special_instructions && (
                    <p className="mt-2 text-xs text-blue-700 bg-blue-50 rounded p-2">
                      ℹ {item.special_instructions}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="flex gap-3">
          <Button variant="outline" onClick={() => router.back()}>Back</Button>
          {rx.status === "active" && (
            <Button onClick={() => router.push(`/dashboard/verification?prescription_id=${rx.id}`)}>
              Use in Verification
            </Button>
          )}
        </div>
      </div>

      {/* Discontinue Modal */}
      <Modal open={showDiscontinue} onClose={() => setShowDiscontinue(false)} title="Discontinue Prescription">
        <div className="space-y-4">
          <Alert level="warning">
            This will mark the prescription as discontinued. This action is recorded in the audit log.
          </Alert>
          <div>
            <label className="text-sm font-medium text-slate-700">Reason *</label>
            <textarea
              rows={3}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Clinical reason for discontinuation…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setShowDiscontinue(false)}>Cancel</Button>
            <Button variant="destructive" loading={discontinuing} disabled={!reason.trim()} onClick={handleDiscontinue}>
              Confirm Discontinue
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}
