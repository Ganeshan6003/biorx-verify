"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { WebcamCapture } from "@/components/biometric/WebcamCapture";
import { biometricApi } from "@/services/api";
import { formatDate } from "@/utils/format";
import {
  Fingerprint, User, CheckCircle, XCircle,
  AlertTriangle, RefreshCw, ArrowRight, Search,
  ShieldCheck, Info,
} from "lucide-react";
import Link from "next/link";

interface FaceMatch {
  patient_id: string;
  patient_name: string;
  patient_pid: string;
  medical_record_number: string;
  date_of_birth: string;
  blood_group?: string;
  similarity_score: number;
  confidence_level: string;
  matched: boolean;
  is_active: boolean;
}

export default function FaceSearchPage() {
  const router = useRouter();
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<FaceMatch[] | null>(null);
  const [totalEnrolled, setTotalEnrolled] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const handleCapture = useCallback((blob: Blob) => {
    setCapturedBlob(blob);
    setResults(null);
    setError(null);
  }, []);

  const runFaceSearch = async () => {
    if (!capturedBlob) return;
    setSearching(true);
    setError(null);
    setResults(null);
    try {
      const res = await biometricApi.searchByFace(capturedBlob, 5);
      setResults(res.data.matches);
      setTotalEnrolled(res.data.total_enrolled);
      setWarnings(res.data.probe_warnings ?? []);
    } catch (err: any) {
      const detail = err?.response?.data?.detail ?? "";
      if (err?.response?.status === 422) {
        setError("No face detected in the image. Please capture a clear face photo.");
      } else {
        setError(detail || "Face search failed. Please try again.");
      }
    } finally {
      setSearching(false);
    }
  };

  const reset = () => {
    setCapturedBlob(null);
    setResults(null);
    setError(null);
    setWarnings([]);
  };

  /* ── Score colour helpers ──────────────────────────────────────────── */
  const scoreColor = (s: number) =>
    s >= 0.95 ? "text-green-700"
      : s >= 0.80 ? "text-yellow-700"
      : "text-red-600";

  const scoreBg = (s: number) =>
    s >= 0.95 ? "bg-green-500"
      : s >= 0.80 ? "bg-yellow-500"
      : "bg-red-400";

  const confidenceBadge = (level: string): "success" | "warning" | "danger" | "neutral" =>
    level === "high" ? "success"
      : level === "medium" ? "warning"
      : level === "low" ? "danger"
      : "neutral";

  return (
    <DashboardShell title="Find Patient by Face">
      <div className="max-w-2xl mx-auto space-y-5">

        {/* Info banner */}
        <Alert level="info" className="text-xs">
          <strong>Face Search</strong> — capture a live photo to find a matching patient
          from all enrolled biometrics. Always confirm identity with a second identifier
          before any clinical action.
        </Alert>

        {/* Webcam capture card */}
        <Card>
          <h3 className="font-semibold text-slate-900 mb-1 flex items-center gap-2">
            <Fingerprint className="h-5 w-5 text-blue-600" />
            Capture Patient Face
          </h3>
          <p className="text-xs text-gray-500 mb-4">
            {totalEnrolled > 0
              ? `Searching across ${totalEnrolled} enrolled patient${totalEnrolled !== 1 ? "s" : ""}`
              : "Position the patient's face in the camera and capture."}
          </p>

          <WebcamCapture
            onCapture={handleCapture}
            capturing={searching}
            status={
              searching ? "Searching enrolled patients…"
                : capturedBlob ? "Photo captured — ready to search"
                : "Start camera → position face → capture"
            }
          />

          {error && <Alert level="error" className="mt-3 text-sm">{error}</Alert>}

          <div className="mt-4 flex gap-3 flex-wrap">
            <Button
              onClick={runFaceSearch}
              loading={searching}
              disabled={!capturedBlob}
              size="lg"
            >
              <Search className="h-4 w-4" />
              Search by Face
            </Button>
            {(capturedBlob || results) && (
              <Button variant="outline" onClick={reset}>
                <RefreshCw className="h-3.5 w-3.5" /> Reset
              </Button>
            )}
          </div>
        </Card>

        {/* Results */}
        {results !== null && (
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-blue-600" />
                Search Results
              </h3>
              <Badge variant={results.length > 0 ? "success" : "neutral"}>
                {results.length} match{results.length !== 1 ? "es" : ""} found
              </Badge>
            </div>

            {results.length === 0 ? (
              <div className="text-center py-8">
                <XCircle className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="font-medium text-gray-600">No matching patient found</p>
                <p className="text-sm text-gray-400 mt-1">
                  The face does not match any enrolled patient.
                  {totalEnrolled === 0 && " No patients have biometrics enrolled yet."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {results.map((match, i) => (
                  <div
                    key={match.patient_id}
                    className={`rounded-xl border-2 p-4 transition-all ${
                      match.matched
                        ? "border-green-300 bg-green-50"
                        : match.similarity_score >= 0.70
                        ? "border-yellow-200 bg-yellow-50"
                        : "border-gray-200 bg-gray-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      {/* Rank + patient info */}
                      <div className="flex items-start gap-3">
                        <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold shrink-0 ${
                          i === 0 ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-600"
                        }`}>
                          {i + 1}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-slate-900">{match.patient_name}</p>
                            <Badge variant={confidenceBadge(match.confidence_level)} className="text-xs">
                              {match.confidence_level} confidence
                            </Badge>
                            {match.matched && (
                              <span className="flex items-center gap-1 text-xs text-green-700 font-medium">
                                <CheckCircle className="h-3.5 w-3.5" /> Match
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-3 text-xs text-gray-600">
                            <span className="font-mono">{match.patient_pid}</span>
                            <span>MRN: <strong>{match.medical_record_number}</strong></span>
                            <span>DOB: <strong>{formatDate(match.date_of_birth)}</strong></span>
                            {match.blood_group && <span>Blood: <strong>{match.blood_group}</strong></span>}
                          </div>
                        </div>
                      </div>

                      {/* Score */}
                      <div className="text-right shrink-0">
                        <p className={`text-2xl font-bold ${scoreColor(match.similarity_score)}`}>
                          {(match.similarity_score * 100).toFixed(1)}%
                        </p>
                        <p className="text-xs text-gray-400">similarity</p>
                      </div>
                    </div>

                    {/* Score bar */}
                    <div className="mt-3">
                      <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${scoreBg(match.similarity_score)}`}
                          style={{ width: `${Math.max(0, Math.min(100, match.similarity_score * 100))}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-gray-400 mt-0.5">
                        <span>0%</span>
                        <span>Threshold: 80%</span>
                        <span>100%</span>
                      </div>
                    </div>

                    {/* Warning for low match */}
                    {!match.matched && match.similarity_score >= 0.60 && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-yellow-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Low confidence — verify with second identifier before proceeding
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="mt-3 flex gap-2 flex-wrap">
                      <Link href={`/dashboard/patients/${match.patient_id}`}>
                        <Button size="sm" variant="outline">
                          <User className="h-3.5 w-3.5" /> View Profile
                        </Button>
                      </Link>
                      <Link href={`/dashboard/verification?patient_id=${match.patient_id}`}>
                        <Button size="sm" variant={match.matched ? "success" : "outline"}>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {match.matched ? "Verify & Administer" : "Open Verification"}
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Safety note */}
            <div className="mt-4 rounded-lg bg-amber-50 border border-amber-100 p-3 flex items-start gap-2 text-xs text-amber-800">
              <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>
                Facial recognition is <strong>assistive only</strong>. Always confirm
                the patient's identity using a second identifier (MRN or date of birth)
                before proceeding with any medication administration.
              </span>
            </div>
          </Card>
        )}

        {/* How it works */}
        {!results && !capturedBlob && (
          <Card className="bg-blue-50 border-blue-100">
            <h3 className="font-semibold text-blue-900 mb-3 text-sm flex items-center gap-2">
              <Info className="h-4 w-4" /> How Face Search Works
            </h3>
            <ol className="space-y-2 text-sm text-blue-800">
              <li className="flex gap-2">
                <span className="font-bold text-blue-600 shrink-0">1.</span>
                Start the camera and capture the patient's face.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-blue-600 shrink-0">2.</span>
                The system compares the face against all enrolled biometric templates.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-blue-600 shrink-0">3.</span>
                Top matching patients are shown with similarity scores.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-blue-600 shrink-0">4.</span>
                Confirm the match with a second identifier, then proceed to verification.
              </li>
            </ol>
            <div className="mt-3 text-xs text-blue-700">
              <strong>Note:</strong> Only patients with enrolled biometrics appear in results.
              Enroll patients via <Link href="/dashboard/biometric" className="underline">Biometric Verification</Link>.
            </div>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
