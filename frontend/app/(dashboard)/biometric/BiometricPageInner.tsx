"use client";

import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { WebcamCapture } from "@/components/biometric/WebcamCapture";
import { biometricApi, patientApi } from "@/services/api";
import type { Patient } from "@/types";
import { toast } from "sonner";
import {
  Search, Fingerprint, ShieldCheck, AlertTriangle,
  CheckCircle, XCircle, Info, RefreshCw, Trash2,
} from "lucide-react";
import { formatDate } from "@/utils/format";

type Mode = "enroll" | "verify";

interface VerifyResult {
  matched: boolean;
  similarity_score: number;
  confidence_level: string;
  requires_review: boolean;
  warnings: string[];
  note: string;
}

export default function BiometricPageInner() {
  const searchParams = useSearchParams();
  const prePatientId = searchParams.get("patient_id") ?? "";

  const [mode, setMode] = useState<Mode>("enroll");
  const [patientSearch, setPatientSearch] = useState(prePatientId);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [enrollResult, setEnrollResult] = useState<{ quality_score: number; model: string; warnings: string[] } | null>(null);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  /* ΓöÇΓöÇ Load patient from URL param ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
  useEffect(() => {
    if (!prePatientId) return;
    patientApi.get(prePatientId)
      .then((r) => { setPatient(r.data); setPatientSearch(r.data.patient_id); })
      .catch(() => {});
  }, [prePatientId]);

  /* ΓöÇΓöÇ Patient search ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
  const searchPatient = async () => {
    if (!patientSearch.trim()) return;
    setError(null);
    setPatient(null);
    setEnrollResult(null);
    setVerifyResult(null);
    setCapturedBlob(null);
    try {
      // try direct ID first
      const res = await patientApi.get(patientSearch.trim());
      setPatient(res.data);
    } catch {
      try {
        const res = await patientApi.list({ search: patientSearch.trim(), limit: 1 });
        if (res.data.length > 0) setPatient(res.data[0]);
        else setError("Patient not found. Check the ID or MRN.");
      } catch { setError("Search failed ΓÇö check network connection."); }
    }
  };

  /* ΓöÇΓöÇ Enroll ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
  const handleEnroll = async () => {
    if (!patient || !capturedBlob || !consentChecked) return;
    setProcessing(true);
    setError(null);
    setEnrollResult(null);
    try {
      const res = await biometricApi.enroll(patient.id, capturedBlob, true);
      setEnrollResult(res.data);
      setPatient({ ...patient, biometric_enrolled: true });
      toast.success("Biometric template enrolled and stored.");
    } catch (err: any) {
      const msg = err?.response?.data?.detail ?? "Enrollment failed.";
      setError(msg);
      toast.error(msg);
    } finally { setProcessing(false); }
  };

  /* ΓöÇΓöÇ Verify ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
  const handleVerify = async () => {
    if (!patient || !capturedBlob) return;
    setProcessing(true);
    setError(null);
    setVerifyResult(null);
    try {
      const res = await biometricApi.verify(patient.id, capturedBlob);
      setVerifyResult(res.data);
    } catch (err: any) {
      const detail = err?.response?.data?.detail ?? "";
      if (err?.response?.status === 404) {
        setError("No biometric template enrolled for this patient. Enroll first.");
      } else {
        setError(detail || "Verification failed.");
      }
    } finally { setProcessing(false); }
  };

  /* ΓöÇΓöÇ Revoke ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
  const handleRevoke = async () => {
    if (!patient) return;
    if (!window.confirm(`Revoke biometric template for ${patient.full_name.replace("[DEMO] ", "")}?`)) return;
    try {
      await biometricApi.revoke(patient.id);
      setPatient({ ...patient, biometric_enrolled: false });
      setEnrollResult(null);
      setVerifyResult(null);
      toast.success("Biometric template revoked.");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? "Revoke failed.");
    }
  };

  const reset = () => {
    setCapturedBlob(null);
    setEnrollResult(null);
    setVerifyResult(null);
    setError(null);
    setConsentChecked(false);
  };

  /* ΓöÇΓöÇ Similarity colour ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */
  const scoreColor = (score: number) =>
    score >= 0.95 ? "text-green-700" : score >= 0.80 ? "text-yellow-700" : "text-red-700";

  const confidenceBadge = (level: string): "success" | "warning" | "danger" | "neutral" =>
    level === "high" ? "success" : level === "medium" ? "warning" : level === "low" ? "danger" : "neutral";

  return (
    <DashboardShell title="Biometric Enrollment & Verification">
      <div className="max-w-2xl mx-auto space-y-5">

        {/* ΓöÇΓöÇ Mode Tabs ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        <div className="flex gap-2 p-1 bg-gray-100 rounded-xl w-fit">
          <button
            onClick={() => { setMode("enroll"); reset(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              mode === "enroll" ? "bg-white shadow text-blue-700" : "text-gray-600 hover:text-gray-800"
            }`}
          >
            <Fingerprint className="h-4 w-4" /> Enroll Patient
          </button>
          <button
            onClick={() => { setMode("verify"); reset(); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              mode === "verify" ? "bg-white shadow text-blue-700" : "text-gray-600 hover:text-gray-800"
            }`}
          >
            <ShieldCheck className="h-4 w-4" /> Verify Identity
          </button>
        </div>

        {/* ΓöÇΓöÇ Patient Search ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        <Card>
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Select Patient</h3>
          <div className="flex gap-2">
            <Input
              placeholder="Enter Patient ID (PAT-DEMO-0001) or MRN"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchPatient()}
            />
            <Button variant="outline" onClick={searchPatient}>
              <Search className="h-4 w-4" /> Find
            </Button>
          </div>

          {patient && (
            <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-blue-900">
                      {patient.full_name.replace("[DEMO] ", "")}
                    </p>
                    <Badge variant={patient.biometric_enrolled ? "success" : "warning"}>
                      {patient.biometric_enrolled ? "Biometric Enrolled" : "Not Enrolled"}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-blue-700">
                    <span>ID: <strong>{patient.patient_id}</strong></span>
                    <span>MRN: <strong>{patient.medical_record_number}</strong></span>
                    <span>DOB: <strong>{formatDate(patient.date_of_birth)}</strong></span>
                    {patient.blood_group && <span>Blood: <strong>{patient.blood_group}</strong></span>}
                  </div>
                </div>
                {patient.biometric_enrolled && (
                  <Button variant="ghost" size="sm" onClick={handleRevoke} className="text-red-500 hover:text-red-700 shrink-0">
                    <Trash2 className="h-3.5 w-3.5" /> Revoke
                  </Button>
                )}
              </div>
            </div>
          )}
        </Card>

        {/* ΓöÇΓöÇ Webcam + Action ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {patient && (
          <Card>
            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
              {mode === "enroll"
                ? <><Fingerprint className="h-4 w-4 text-blue-600" /> Facial Enrollment Capture</>
                : <><ShieldCheck className="h-4 w-4 text-blue-600" /> Live Verification Capture</>
              }
            </h3>

            {/* Info banners */}
            {mode === "enroll" && (
              <Alert level="info" className="mb-4 text-xs">
                <strong>Informed Consent Required.</strong> Patient must explicitly agree before
                enrollment. Raw images are not stored. The embedding is encrypted at rest.
              </Alert>
            )}
            {mode === "verify" && (
              <Alert level="info" className="mb-4 text-xs">
                Facial recognition is <strong>assistive only</strong>. A second patient identifier
                and authorized staff confirmation are always required.
              </Alert>
            )}

            {/* Webcam */}
            <WebcamCapture
              onCapture={(blob) => { setCapturedBlob(blob); setVerifyResult(null); setEnrollResult(null); setError(null); }}
              capturing={processing}
              status={
                processing ? "ProcessingΓÇª"
                  : capturedBlob ? "Image captured ΓÇö ready to submit"
                  : "Start camera, position face in oval, capture"
              }
            />

            {/* Consent checkbox (enroll only) */}
            {mode === "enroll" && (
              <label className="mt-4 flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 rounded border-gray-300 text-blue-600"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                />
                <span className="text-sm text-slate-700">
                  I confirm the patient has provided <strong>explicit informed consent</strong> for
                  biometric enrollment and understands how their data will be stored and used.
                </span>
              </label>
            )}

            {/* Error */}
            {error && <Alert level="error" className="mt-3">{error}</Alert>}

            {/* ΓöÇΓöÇ Enrollment Result ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
            {enrollResult && (
              <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <p className="font-semibold text-green-800">Biometric template enrolled and stored</p>
                </div>
                <div className="text-sm text-green-700 space-y-0.5">
                  <p>Quality score: <strong>{(enrollResult.quality_score * 100).toFixed(0)}%</strong></p>
                  <p>Model: <code className="text-xs bg-green-100 px-1 rounded">{enrollResult.model}</code></p>
                </div>
                {enrollResult.warnings?.map((w, i) => (
                  <p key={i} className="text-xs text-green-600 italic">{w}</p>
                ))}
                <p className="text-xs text-green-600 mt-1">
                  The embedding is encrypted and stored. Use <strong>Verify Identity</strong> tab to test matching.
                </p>
              </div>
            )}

            {/* ΓöÇΓöÇ Verification Result ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
            {verifyResult && (
              <div className={`mt-4 rounded-xl border-2 p-4 space-y-3 ${
                verifyResult.matched
                  ? "border-green-300 bg-green-50"
                  : "border-red-300 bg-red-50"
              }`}>
                <div className="flex items-center gap-3">
                  {verifyResult.matched
                    ? <CheckCircle className="h-6 w-6 text-green-600 shrink-0" />
                    : <XCircle className="h-6 w-6 text-red-600 shrink-0" />
                  }
                  <div>
                    <p className={`font-bold text-base ${verifyResult.matched ? "text-green-800" : "text-red-800"}`}>
                      {verifyResult.matched ? "Identity Match Confirmed" : "Identity Not Matched"}
                    </p>
                    {!verifyResult.matched && (
                      <p className="text-sm text-red-700">Manual identity verification required.</p>
                    )}
                  </div>
                </div>

                {/* Score bar */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-gray-500">Similarity Score</span>
                    <span className={`text-sm font-bold ${scoreColor(verifyResult.similarity_score)}`}>
                      {(verifyResult.similarity_score * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        verifyResult.similarity_score >= 0.95
                          ? "bg-green-500"
                          : verifyResult.similarity_score >= 0.80
                          ? "bg-yellow-500"
                          : "bg-red-500"
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, verifyResult.similarity_score * 100))}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-400 mt-0.5">
                    <span>0%</span>
                    <span className="text-gray-500">Threshold: 80%</span>
                    <span>100%</span>
                  </div>
                </div>

                {/* Confidence + review */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-gray-500">Confidence:</span>
                    <Badge variant={confidenceBadge(verifyResult.confidence_level)}>
                      {verifyResult.confidence_level}
                    </Badge>
                  </div>
                  {verifyResult.requires_review && (
                    <div className="flex items-center gap-1 text-xs text-yellow-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Additional verification recommended
                    </div>
                  )}
                </div>

                {/* Note */}
                <div className="flex items-start gap-1.5 text-xs text-gray-500">
                  <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  {verifyResult.note}
                </div>

                {/* Warnings */}
                {verifyResult.warnings?.filter(w => !w.includes("[DEMO")).map((w, i) => (
                  <p key={i} className="text-xs text-gray-500">{w}</p>
                ))}
              </div>
            )}

            {/* Action buttons */}
            <div className="mt-4 flex gap-3 flex-wrap">
              {mode === "enroll" ? (
                <Button
                  onClick={handleEnroll}
                  loading={processing}
                  disabled={!capturedBlob || !consentChecked}
                >
                  <Fingerprint className="h-4 w-4" />
                  {enrollResult ? "Re-enroll" : "Enroll Biometric"}
                </Button>
              ) : (
                <Button
                  onClick={handleVerify}
                  loading={processing}
                  disabled={!capturedBlob}
                  variant={verifyResult?.matched ? "success" : "default"}
                >
                  <ShieldCheck className="h-4 w-4" />
                  {verifyResult ? "Verify Again" : "Verify Identity"}
                </Button>
              )}

              {(capturedBlob || enrollResult || verifyResult) && (
                <Button variant="outline" onClick={reset}>
                  <RefreshCw className="h-3.5 w-3.5" /> Reset
                </Button>
              )}
            </div>
          </Card>
        )}

        {/* ΓöÇΓöÇ How it works ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {!patient && (
          <Card className="bg-blue-50 border-blue-100">
            <h3 className="font-semibold text-blue-900 mb-3 text-sm">How Biometric Verification Works</h3>
            <ol className="space-y-2 text-sm text-blue-800">
              <li className="flex gap-2"><span className="font-bold text-blue-600 shrink-0">1.</span> Search for a patient using their ID or MRN above.</li>
              <li className="flex gap-2"><span className="font-bold text-blue-600 shrink-0">2.</span> <strong>Enroll:</strong> capture the patient's face using the webcam. The system extracts a facial embedding (a numerical representation), encrypts it, and stores it securely. The raw image is not saved.</li>
              <li className="flex gap-2"><span className="font-bold text-blue-600 shrink-0">3.</span> <strong>Verify:</strong> capture a live face frame. The system generates a new embedding and compares it to the stored one using cosine similarity. A score ΓëÑ 80% = match.</li>
              <li className="flex gap-2"><span className="font-bold text-blue-600 shrink-0">4.</span> Facial recognition is <strong>assistive only</strong> ΓÇö a second identifier is always required before medication administration.</li>
            </ol>
            <div className="mt-4 rounded-lg bg-amber-50 border border-amber-100 p-3 text-xs text-amber-800">
              <strong>DEMO MODE:</strong> Uses OpenCV face detection + coarse face-region hash for stable matching across webcam frames. Same face = score ~100%. Different face = score ~0%.
            </div>
          </Card>
        )}

        {/* ΓöÇΓöÇ Demo patients quick-select ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {!patient && (
          <Card>
            <p className="text-xs font-semibold text-gray-500 uppercase mb-3">Demo Patients</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                { id: "PAT-DEMO-0001", name: "Arjun Kumar", mrn: "MRN-DEMO-0001" },
                { id: "PAT-DEMO-0002", name: "Priya Sharma", mrn: "MRN-DEMO-0002" },
                { id: "PAT-DEMO-0003", name: "Ravi Nair", mrn: "MRN-DEMO-0003" },
                { id: "PAT-DEMO-0004", name: "Meena Gupta", mrn: "MRN-DEMO-0004" },
                { id: "PAT-DEMO-0005", name: "Suresh Pillai", mrn: "MRN-DEMO-0005" },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => { setPatientSearch(p.id); }}
                  className="text-left rounded-lg border border-gray-200 px-3 py-2.5 hover:border-blue-400 hover:bg-blue-50 transition-colors"
                >
                  <p className="text-sm font-medium text-slate-800">{p.name}</p>
                  <p className="text-xs text-gray-400">{p.id} ┬╖ {p.mrn}</p>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-400">
              Click a patient then press <strong>Find</strong>, or type their ID manually.
            </p>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}

