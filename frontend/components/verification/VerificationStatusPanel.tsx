"use client";

import { CheckCircle, XCircle, AlertTriangle, Info } from "lucide-react";
import type { VerificationResult, VerificationStatus } from "@/types";
import { cn } from "@/utils/cn";

interface Props {
  result: VerificationResult;
}

const STATUS_STYLES: Record<
  VerificationStatus,
  { bg: string; border: string; icon: React.ReactNode; label: string }
> = {
  VERIFIED: {
    bg: "bg-green-50",
    border: "border-green-300",
    icon: <CheckCircle className="h-6 w-6 text-green-600" />,
    label: "Verification Checks Passed",
  },
  IDENTITY_REVIEW_REQUIRED: {
    bg: "bg-yellow-50",
    border: "border-yellow-300",
    icon: <AlertTriangle className="h-6 w-6 text-yellow-600" />,
    label: "Identity Review Required",
  },
  PRESCRIPTION_MISMATCH: {
    bg: "bg-red-50",
    border: "border-red-300",
    icon: <XCircle className="h-6 w-6 text-red-600" />,
    label: "MEDICATION SAFETY ALERT – DO NOT ADMINISTER",
  },
  MEDICATION_MISMATCH: {
    bg: "bg-red-50",
    border: "border-red-300",
    icon: <XCircle className="h-6 w-6 text-red-600" />,
    label: "MEDICATION SAFETY ALERT – DO NOT ADMINISTER",
  },
  ALLERGY_ALERT: {
    bg: "bg-red-50",
    border: "border-red-400",
    icon: <XCircle className="h-6 w-6 text-red-700" />,
    label: "ALLERGY ALERT – DO NOT ADMINISTER",
  },
  EXPIRED_MEDICATION: {
    bg: "bg-red-50",
    border: "border-red-300",
    icon: <XCircle className="h-6 w-6 text-red-600" />,
    label: "MEDICATION SAFETY ALERT – Expired Medication",
  },
  DUPLICATE_ADMINISTRATION: {
    bg: "bg-yellow-50",
    border: "border-yellow-300",
    icon: <AlertTriangle className="h-6 w-6 text-yellow-600" />,
    label: "Duplicate Administration Detected",
  },
  INVALID_PRESCRIPTION: {
    bg: "bg-red-50",
    border: "border-red-300",
    icon: <XCircle className="h-6 w-6 text-red-600" />,
    label: "MEDICATION SAFETY ALERT – Invalid Prescription",
  },
  LIVENESS_FAILURE: {
    bg: "bg-red-50",
    border: "border-red-300",
    icon: <XCircle className="h-6 w-6 text-red-600" />,
    label: "Liveness Check Failed",
  },
  SYSTEM_ERROR: {
    bg: "bg-gray-50",
    border: "border-gray-300",
    icon: <Info className="h-6 w-6 text-gray-600" />,
    label: "System Error – Contact Administrator",
  },
};

function CheckRow({
  label,
  passed,
}: {
  label: string;
  passed: boolean;
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      {passed ? (
        <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
      ) : (
        <XCircle className="h-4 w-4 text-red-500 shrink-0" />
      )}
      <span className={passed ? "text-green-800" : "text-red-700"}>{label}</span>
    </div>
  );
}

export function VerificationStatusPanel({ result }: Props) {
  const style = STATUS_STYLES[result.overall_status] ?? STATUS_STYLES.SYSTEM_ERROR;
  const isVerified = result.overall_status === "VERIFIED";

  return (
    <div
      className={cn(
        "rounded-xl border-2 p-5 space-y-4",
        style.bg,
        style.border
      )}
      role="status"
      aria-live="assertive"
    >
      {/* Header */}
      <div className="flex items-center gap-3">
        {style.icon}
        <div>
          <p className="font-bold text-base text-slate-900">{style.label}</p>
          <p className="text-xs text-gray-500 font-mono">{result.overall_status}</p>
        </div>
      </div>

      {/* Three-way check grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 bg-white/60 rounded-lg p-3">
        <CheckRow label="Patient Identity" passed={result.patient_verified} />
        <CheckRow label="Prescription Valid" passed={result.prescription_verified} />
        <CheckRow label="Medication Match" passed={result.medication_verified} />
      </div>

      {/* Additional checks */}
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
        {result.allergy_alert && (
          <div className="flex items-center gap-2 text-sm text-red-700 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Allergy Conflict
          </div>
        )}
        {result.expiry_alert && (
          <div className="flex items-center gap-2 text-sm text-red-700 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Expired Medication
          </div>
        )}
        {result.duplicate_alert && (
          <div className="flex items-center gap-2 text-sm text-yellow-700 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Duplicate Detected
          </div>
        )}
      </div>

      {/* Face similarity */}
      {result.face_similarity_score !== undefined && (
        <p className="text-xs text-gray-600">
          Face similarity score:{" "}
          <strong>{(result.face_similarity_score * 100).toFixed(1)}%</strong>
          {" "}(assistive only — not sole verification method)
        </p>
      )}

      {/* Failure reason */}
      {result.failure_reason && (
        <div className="rounded bg-white/80 border border-red-200 p-3 text-sm text-red-800">
          <strong>Reason:</strong> {result.failure_reason}
        </div>
      )}

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="space-y-1">
          {result.warnings.map((w, i) => (
            <p key={i} className="text-xs text-gray-600 flex items-start gap-1">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              {w}
            </p>
          ))}
        </div>
      )}

      {/* Human confirmation note */}
      {isVerified && result.requires_human_confirmation && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800">
          <strong>⚠ Authorized nurse confirmation required</strong> before medication
          administration. Do not administer solely based on this verification result.
        </div>
      )}
    </div>
  );
}
