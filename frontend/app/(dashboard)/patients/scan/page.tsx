"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { BarcodeScanner } from "@/components/scanner/BarcodeScanner";
import { QrCode, User, ExternalLink, Search } from "lucide-react";

export default function PatientQRScanPage() {
  const router = useRouter();
  const [manualId, setManualId] = useState("");
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleScan = useCallback((value: string) => {
    setError(null);
    setLastScanned(value);

    // The QR encodes a full URL like: http://localhost:3000/patient-scan/<id>
    // Extract the patient ID from the URL or use the value directly if it's just an ID
    let patientId = value.trim();
    const urlMatch = value.match(/\/patient-scan\/([a-f0-9-]{36})/i);
    if (urlMatch) {
      patientId = urlMatch[1];
    } else if (value.startsWith("http")) {
      // URL but different format — open it directly
      window.open(value, "_blank");
      return;
    }

    // Validate UUID format
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidPattern.test(patientId)) {
      router.push(`/patient-scan/${patientId}`);
    } else {
      setError(`Scanned value does not appear to be a patient QR code: "${value.substring(0, 60)}"`);
    }
  }, [router]);

  const handleManualSearch = () => {
    if (!manualId.trim()) return;
    setError(null);
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidPattern.test(manualId.trim())) {
      router.push(`/patient-scan/${manualId.trim()}`);
    } else {
      setError("Please enter a valid patient UUID (found on the QR code label).");
    }
  };

  return (
    <DashboardShell title="Scan Patient QR Code">
      <div className="max-w-2xl mx-auto space-y-5">

        <Alert level="info" className="text-xs">
          Point the camera at a patient QR code to instantly view their full details —
          personal info, allergies, active prescriptions, and administration history.
        </Alert>

        {/* Scanner */}
        <Card>
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <QrCode className="h-5 w-5 text-blue-600" />
            Scan Patient QR Code
          </h3>
          <BarcodeScanner onScan={handleScan} />

          {lastScanned && !error && (
            <div className="mt-3 rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-800">
              Scanned: <code className="font-mono text-xs">{lastScanned.substring(0, 60)}</code>
              <p className="text-xs mt-0.5">Redirecting to patient details…</p>
            </div>
          )}
          {error && <Alert level="error" className="mt-3">{error}</Alert>}
        </Card>

        {/* Manual entry */}
        <Card>
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <User className="h-5 w-5 text-blue-600" />
            Or Enter Patient ID Manually
          </h3>
          <div className="flex gap-2">
            <Input
              placeholder="Patient UUID (e.g. 00000000-0000-0000-0000-000000000200)"
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleManualSearch()}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Button onClick={handleManualSearch} disabled={!manualId.trim()}>
              View
            </Button>
          </div>
          <p className="text-xs text-gray-400 mt-2">
            The UUID is printed below each patient's QR code, or find it on the Patients page.
          </p>

          {/* Demo quick links */}
          <div className="mt-4">
            <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Demo Patients</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                { name: "Arjun Kumar",   id: "00000000-0000-0000-0000-000000000200" },
                { name: "Priya Sharma",  id: "00000000-0000-0000-0000-000000000201" },
                { name: "Ravi Nair",     id: "00000000-0000-0000-0000-000000000202" },
                { name: "Meena Gupta",   id: "00000000-0000-0000-0000-000000000203" },
                { name: "Suresh Pillai", id: "00000000-0000-0000-0000-000000000204" },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => router.push(`/patient-scan/${p.id}`)}
                  className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2.5 hover:border-blue-400 hover:bg-blue-50 transition-colors text-left"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">{p.name}</p>
                    <p className="text-xs text-gray-400 font-mono">{p.id.substring(0, 18)}…</p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-gray-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
