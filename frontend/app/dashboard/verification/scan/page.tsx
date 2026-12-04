"use client";

import { useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { BarcodeScanner } from "@/components/scanner/BarcodeScanner";
import { medicationApi } from "@/services/api";
import { formatDate } from "@/utils/format";
import { Package, AlertTriangle, CheckCircle, XCircle } from "lucide-react";

interface ScanResult {
  found: boolean;
  barcode: string;
  medication?: any;
  batch?: any;
  alerts?: { expired: boolean; recalled: boolean; quarantined: boolean };
  error?: string;
}

export default function MedicationScanPage() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);

  const handleScan = async (barcode: string) => {
    setScanning(true);
    setResult(null);
    try {
      const res = await medicationApi.scan(barcode);
      setResult(res.data);
    } catch (err: any) {
      setResult({ found: false, barcode, error: err?.response?.data?.detail ?? "Scan failed." });
    } finally {
      setScanning(false);
    }
  };

  const getStatusLevel = () => {
    if (!result?.found) return "error";
    if (result.alerts?.expired || result.alerts?.recalled || result.alerts?.quarantined) return "error";
    return "success";
  };

  return (
    <DashboardShell title="Medication Scanner">
      <div className="max-w-2xl mx-auto space-y-5">
        <Alert level="info" className="text-xs">
          Scan a medication barcode or QR code to retrieve product details, batch info, and expiry status.
          A barcode confirms product identity — not that it is prescribed to a specific patient.
        </Alert>

        {/* Scanner */}
        <Card>
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Package className="h-5 w-5 text-blue-600" />
            Scan Medication Barcode
          </h3>
          <BarcodeScanner onScan={handleScan} disabled={scanning} />
          {scanning && (
            <p className="mt-3 text-sm text-blue-600 text-center animate-pulse">Looking up barcode…</p>
          )}
        </Card>

        {/* Result */}
        {result && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-4">Scan Result</h3>

            {!result.found ? (
              <Alert level="error" title="Medication Not Found">
                Barcode <code className="font-mono text-xs bg-red-100 px-1 rounded">{result.barcode}</code> was not found in inventory.
                {result.error && <p className="mt-1">{result.error}</p>}
              </Alert>
            ) : (
              <div className="space-y-4">
                {/* Alert banners */}
                {result.alerts?.expired && (
                  <div className="flex items-center gap-3 rounded-lg bg-red-50 border-2 border-red-300 p-3">
                    <XCircle className="h-6 w-6 text-red-600 shrink-0" />
                    <div>
                      <p className="font-bold text-red-800">EXPIRED MEDICATION — DO NOT ADMINISTER</p>
                      <p className="text-sm text-red-700">This batch has passed its expiry date.</p>
                    </div>
                  </div>
                )}
                {result.alerts?.recalled && (
                  <div className="flex items-center gap-3 rounded-lg bg-red-50 border-2 border-red-300 p-3">
                    <XCircle className="h-6 w-6 text-red-600 shrink-0" />
                    <p className="font-bold text-red-800">RECALLED MEDICATION — DO NOT ADMINISTER</p>
                  </div>
                )}
                {result.alerts?.quarantined && (
                  <div className="flex items-center gap-3 rounded-lg bg-yellow-50 border-2 border-yellow-300 p-3">
                    <AlertTriangle className="h-6 w-6 text-yellow-600 shrink-0" />
                    <p className="font-bold text-yellow-800">QUARANTINED — Do not use without authorisation</p>
                  </div>
                )}
                {!result.alerts?.expired && !result.alerts?.recalled && !result.alerts?.quarantined && (
                  <div className="flex items-center gap-3 rounded-lg bg-green-50 border border-green-200 p-3">
                    <CheckCircle className="h-5 w-5 text-green-600 shrink-0" />
                    <p className="font-semibold text-green-800">Medication found — no safety flags</p>
                  </div>
                )}

                {/* Medication details */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="col-span-2">
                    <span className="text-xs text-gray-400 uppercase font-semibold">Generic Name</span>
                    <p className="font-bold text-lg text-slate-900">{result.medication.generic_name}</p>
                  </div>
                  {result.medication.brand_name && (
                    <div>
                      <span className="text-xs text-gray-400 uppercase font-semibold">Brand Name</span>
                      <p className="text-slate-700">{result.medication.brand_name}</p>
                    </div>
                  )}
                  <div>
                    <span className="text-xs text-gray-400 uppercase font-semibold">Strength</span>
                    <p className="text-slate-700">{result.medication.strength}</p>
                  </div>
                  <div>
                    <span className="text-xs text-gray-400 uppercase font-semibold">Dosage Form</span>
                    <p className="text-slate-700 capitalize">{result.medication.dosage_form}</p>
                  </div>
                  <div>
                    <span className="text-xs text-gray-400 uppercase font-semibold">Medicine Code</span>
                    <p className="font-mono text-xs text-blue-700">{result.medication.medicine_code}</p>
                  </div>
                  <div>
                    <span className="text-xs text-gray-400 uppercase font-semibold">Status</span>
                    <div className="flex gap-1 mt-0.5">
                      <Badge variant={result.medication.is_active ? "success" : "neutral"}>
                        {result.medication.is_active ? "Active" : "Inactive"}
                      </Badge>
                      {result.medication.is_recalled && <Badge variant="danger">Recalled</Badge>}
                    </div>
                  </div>
                </div>

                {/* Batch details */}
                {result.batch && (
                  <div className="rounded-lg bg-gray-50 border border-gray-100 p-3 mt-2">
                    <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Batch Information</p>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-xs text-gray-400">Batch No.</span>
                        <p className="font-mono text-xs">{result.batch.batch_number}</p>
                      </div>
                      <div>
                        <span className="text-xs text-gray-400">Expiry Date</span>
                        <p className={result.alerts?.expired ? "text-red-700 font-bold" : "text-slate-700"}>
                          {formatDate(result.batch.expiry_date)}
                          {result.alerts?.expired && " ⚠ EXPIRED"}
                        </p>
                      </div>
                      <div>
                        <span className="text-xs text-gray-400">Quantity</span>
                        <p className="text-slate-700">{result.batch.quantity}</p>
                      </div>
                    </div>
                  </div>
                )}

                <p className="text-xs text-gray-400 italic">
                  Scanned: <code className="font-mono bg-gray-100 px-1 rounded">{result.barcode}</code>
                </p>
              </div>
            )}
          </Card>
        )}

        {/* Demo hint */}
        <Card className="bg-amber-50 border-amber-100">
          <p className="text-xs font-semibold text-amber-800 mb-2">⚠ Demo Barcodes</p>
          <div className="grid grid-cols-1 gap-1 text-xs text-amber-700 font-mono">
            <span>BARCODE-AMOX-500 → Amoxicillin (valid)</span>
            <span>BARCODE-METF-500 → Metformin (valid)</span>
            <span>BARCODE-PARA-650 → Paracetamol (valid)</span>
            <span>BATCH-BARCODE-LISI-EXPIRED → Lisinopril (EXPIRED)</span>
            <span>BARCODE-PENI-500 → Penicillin V (allergy risk)</span>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
