"use client";

import { useEffect, useState } from "react";
import { patientApi } from "@/services/api";
import { Button } from "./Button";
import { Download, QrCode, Loader2 } from "lucide-react";

interface PatientQRCodeProps {
  patientId: string;
  patientName: string;
  patientPid: string;
  compact?: boolean; // show small version without download button
}

export function PatientQRCode({
  patientId,
  patientName,
  patientPid,
  compact = false,
}: PatientQRCodeProps) {
  const [qrData, setQrData] = useState<{
    qr_base64: string;
    scan_url: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    patientApi
      .getQrCode(patientId)
      .then((r) => setQrData(r.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [patientId]);

  const handleDownload = () => {
    if (!qrData) return;
    const link = document.createElement("a");
    link.href = qrData.qr_base64;
    link.download = `patient-qr-${patientPid}.png`;
    link.click();
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center ${compact ? "h-24 w-24" : "h-48"}`}>
        <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error || !qrData) {
    return (
      <div className={`flex items-center justify-center ${compact ? "h-24 w-24" : "h-48"} bg-gray-50 rounded-lg`}>
        <div className="text-center">
          <QrCode className="h-6 w-6 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-400">QR unavailable</p>
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <img
        src={qrData.qr_base64}
        alt={`QR code for patient ${patientPid}`}
        className="h-24 w-24 rounded border border-gray-200"
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {/* QR image */}
      <div className="rounded-xl border-2 border-blue-100 bg-white p-3 shadow-sm">
        <img
          src={qrData.qr_base64}
          alt={`Patient QR — ${patientName}`}
          className="h-52 w-52 object-contain"
        />
      </div>

      {/* Labels */}
      <div className="text-center">
        <p className="text-sm font-semibold text-slate-800">{patientName}</p>
        <p className="text-xs text-gray-400 font-mono">{patientPid}</p>
        <p className="text-xs text-gray-400 mt-1 max-w-xs break-all">{qrData.scan_url}</p>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={handleDownload}>
          <Download className="h-3.5 w-3.5" />
          Download PNG
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => window.open(qrData.scan_url, "_blank")}
        >
          Open Scan Page
        </Button>
      </div>

      <p className="text-xs text-gray-400 text-center max-w-xs">
        Scan with any QR reader to open the patient detail page.
        <br />
        <span className="text-amber-600">Staff login required to view details.</span>
      </p>
    </div>
  );
}
