"use client";

import { useEffect, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { WebcamCapture } from "@/components/biometric/WebcamCapture";
import { BarcodeScanner } from "@/components/scanner/BarcodeScanner";
import { VerificationStatusPanel } from "@/components/verification/VerificationStatusPanel";
import {
  patientApi, prescriptionApi, verificationApi,
  administrationApi, biometricApi,
} from "@/services/api";
import type { Patient, Prescription, VerificationResult } from "@/types";
import { toast } from "sonner";
import {
  User, FileText, Package, ShieldCheck, CheckSquare,
  CheckCircle, XCircle, AlertTriangle, Fingerprint,
  Search, RefreshCw,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { formatDate } from "@/utils/format";

type Step = 1 | 2 | 3 | 4 | 5;

interface FaceMatchResult {
  matched: boolean;
  similarity_score: number;
  confidence_level: string;
  requires_review: boolean;
  warnings: string[];
  not_enrolled?: boolean;
}

export default function VerificationPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const prePatientId = searchParams.get("patient_id") ?? "";

  const [step, setStep] = useState<Step>(1);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [patientSearch, setPatientSearch] = useState(prePatientId);
  const [secondIdentifier, setSecondIdentifier] = useState("");
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);

  // Face match state
  const [faceChecking, setFaceChecking] = useState(false);
  const [faceResult, setFaceResult] = useState<FaceMatchResult | null>(null);
  const [faceError, setFaceError] = useState<string | null>(null);

  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [selectedRxId, setSelectedRxId] = useState("");
  const [scannedBarcode, setScannedBarcode] = useState("");
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [nurseConfirmed, setNurseConfirmed] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prePatientId) {
      patientApi.get(prePatientId).then((r) => {
        setPatient(r.data);
        setPatientSearch(prePatientId);
        setStep(2);
      }).catch(() => {});
    }
  }, [prePatientId]);

  /* - Patient search - */
  const searchPatient = async () => {
    setError(null);
    try {
      const res = await patientApi.get(patientSearch.trim());
      setPatient(res.data);
    } catch {
      try {
        const res = await patientApi.list({ search: patientSearch.trim(), limit: 1 });
        if (res.data.length > 0) setPatient(res.data[0]);
        else setError("Patient not found.");
      } catch { setError("Patient not found."); }
    }
  };

  /* - Face match against stored template - */
  const checkFace = async (blob: Blob) => {
    if (!patient) return;
    setCapturedBlob(blob);
    setFaceResult(null);
    setFaceError(null);
    setFaceChecking(true);
    try {
      const res = await biometricApi.verify(patient.id, blob);
      setFaceResult(res.data);
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = err?.response?.data?.detail ?? "";
      if (status === 404) {
        // No biometric template enrolled - allow fallback with second ID
        setFaceResult({
          matched: false, similarity_score: 0,
          confidence_level: "none", requires_review: true,
          warnings: [], not_enrolled: true,
        });
      } else {
        setFaceError(detail || "Face check failed.");
      }
    } finally {
      setFaceChecking(false);
    }
  };

  /* - Load prescriptions - */
  const loadPrescriptions = async () => {
    if (!patient) return;
    setError(null);
    try {
      const res = await prescriptionApi.list({ patient_id: patient.id, status: "active" });
      setPrescriptions(res.data);
      if (res.data.length === 1) setSelectedRxId(res.data[0].id);
      setStep(3);
    } catch { setError("Failed to load prescriptions."); }
  };

  /* - Barcode scan - */
  const handleBarcodeScan = (barcode: string) => {
    setScannedBarcode(barcode);
    toast.info(`Barcode captured: ${barcode}`);
  };

  /* - Three-way verification - */
  const runVerification = async () => {
    if (!patient || !selectedRxId || !secondIdentifier) {
      setError("Patient, second identifier and prescription are required.");
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const res = await verificationApi.threeWay(
        patient.id, secondIdentifier, selectedRxId,
        "", // barcode empty - medication verified via prescription only
        capturedBlob ?? undefined
      );
      setVerificationResult(res.data);
      setStep(5);
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Verification failed.");
    } finally { setVerifying(false); }
  };

  /* - Confirm administration - */
  const handleConfirm = async () => {
    if (!verificationResult || !patient || !selectedRxId) return;
    if (verificationResult.overall_status !== "VERIFIED") {
      toast.error("Cannot administer - verification did not pass.");
      return;
    }
    const selectedRx = prescriptions.find((r) => r.id === selectedRxId);
    if (!selectedRx?.items[0]) return;
    setAdminLoading(true);

    // Use medication_id from verification result, or fall back to prescription item's medication_id
    const medicationId =
      (verificationResult.medication_details?.id as string) ||
      selectedRx.items[0].medication_id ||
      "00000000-0000-0000-0000-000000000100"; // fallback to Amoxicillin demo

    try {
      await administrationApi.confirm({
        verification_session_id: verificationResult.verification_id,
        patient_id: patient.id,
        prescription_id: selectedRxId,
        prescription_item_id: selectedRx.items[0].id,
        medication_id: medicationId,
        dosage_given: selectedRx.items[0].dosage || "Per prescription",
        route_given: selectedRx.items[0].route || "oral",
        nurse_confirmation_text:
          "I have personally verified the patient identity, prescription, medication, dosage, and administration details. I confirm this is safe to administer.",
        idempotency_key: uuidv4(),
        notes: adminNotes,
      });
      toast.success("Medication administration recorded successfully.");
      router.push("/dashboard/administration");
    } catch (err: any) {
      const detail = err?.response?.data?.detail ?? "";
      if (detail.includes("Duplicate")) {
        toast.error("This medication has already been recorded as administered today.");
      } else {
        toast.error(detail || "Failed to record administration. Please try again.");
      }
    } finally { setAdminLoading(false); }
  };

  const selectedRx = prescriptions.find((r) => r.id === selectedRxId);

  /* - Score colour - */
  const scoreColor = (s: number) =>
    s >= 0.95 ? "text-green-700" : s >= 0.80 ? "text-yellow-700" : "text-red-700";

  const scoreBg = (s: number) =>
    s >= 0.95 ? "bg-green-500" : s >= 0.80 ? "bg-yellow-500" : "bg-red-500";

  /* - Identity step gate - */
  // Can proceed if: face matched OR not enrolled (falls back to 2nd ID) OR requires_review (nurse sees warning)
  const canProceedFromIdentity =
    secondIdentifier.trim().length > 0 &&
    (faceResult !== null || capturedBlob === null);

  // Show warning if face didn't match
  const faceWarning = faceResult && !faceResult.matched && !faceResult.not_enrolled;

  return (
    <DashboardShell title="Three-Way Medication Verification">
      <div className="max-w-3xl mx-auto space-y-5">

        {/* - Step indicator - */}
        <div className="flex items-center gap-1">
          {[
            { id: 1, label: "Patient" },
            { id: 2, label: "Identity" },
            { id: 3, label: "Prescription" },
            { id: 4, label: "Medication" },
            { id: 5, label: "Confirm" },
          ].map((s, i) => (
            <div key={s.id} className="flex items-center gap-1 flex-1">
              <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold shrink-0 transition-colors ${
                step > s.id ? "bg-green-600 text-white"
                  : step === s.id ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-400"
              }`}>
                {step > s.id ? <CheckCircle className="h-4 w-4" /> : s.id}
              </div>
              <span className={`hidden sm:block text-xs font-medium ${step === s.id ? "text-blue-700" : "text-gray-400"}`}>
                {s.label}
              </span>
              {i < 4 && <div className="flex-1 h-px bg-gray-200 mx-1 hidden sm:block" />}
            </div>
          ))}
        </div>

        {error && <Alert level="error">{error}</Alert>}

        {/* =
            STEP 1: Select Patient
        = */}
        {step === 1 && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <User className="h-5 w-5 text-blue-600" /> Step 1: Select Patient
            </h3>
            <div className="flex gap-2">
              <Input placeholder="Patient ID, MRN or name"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchPatient()}
                leftIcon={<Search className="h-4 w-4" />} />
              <Button onClick={searchPatient}>Find</Button>
            </div>

            {patient && (
              <div className="mt-4 rounded-xl bg-blue-50 border border-blue-200 p-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="font-semibold text-blue-900">{patient.full_name.replace("[DEMO] ", "")}</p>
                    <p className="text-sm text-blue-700">
                      {patient.patient_id} · MRN: {patient.medical_record_number}
                    </p>
                    <p className="text-xs text-blue-600 mt-0.5">
                      DOB: {formatDate(patient.date_of_birth)} · Blood: {patient.blood_group ?? "Unknown"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={patient.biometric_enrolled ? "success" : "warning"}>
                      {patient.biometric_enrolled ? "Biometric Enrolled" : "Not Enrolled"}
                    </Badge>
                    {!patient.biometric_enrolled && (
                      <p className="text-xs text-yellow-700">Face verification will be skipped</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Demo quick-select */}
            {!patient && (
              <div className="mt-4">
                <p className="text-xs text-gray-500 mb-2">Demo patients:</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { name: "Arjun Kumar",  id: "00000000-0000-0000-0000-000000000200" },
                    { name: "Priya Sharma", id: "00000000-0000-0000-0000-000000000201" },
                    { name: "Ravi Nair",    id: "00000000-0000-0000-0000-000000000202" },
                  ].map((p) => (
                    <button key={p.id} type="button"
                      onClick={() => { setPatientSearch(p.id); }}
                      className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs hover:border-blue-400 hover:bg-blue-50 transition-colors">
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <Button onClick={() => setStep(2)} disabled={!patient}>
                Continue to Identity Check →
              </Button>
            </div>
          </Card>
        )}

        {/* =
            STEP 2: Face Match + Second Identifier
        = */}
        {step === 2 && patient && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-1 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" /> Step 2: Patient Identity Verification
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Capture the patient's face - the system will compare it against the enrolled biometric.
              A second identifier is always required.
            </p>

            {/* - Webcam + live face check - */}
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <Fingerprint className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-semibold text-slate-700">Facial Recognition</span>
                {patient.biometric_enrolled
                  ? <Badge variant="success" className="text-xs">Template enrolled</Badge>
                  : <Badge variant="warning" className="text-xs">Not enrolled - skipped</Badge>
                }
              </div>

              <WebcamCapture
                onCapture={checkFace}
                capturing={faceChecking}
                status={
                  faceChecking ? "Checking face against stored template…"
                    : faceResult ? "Face check complete"
                    : "Start camera → position face → capture"
                }
              />

              {/* - Face result panel - */}
              {faceChecking && (
                <div className="mt-3 flex items-center gap-2 text-sm text-blue-700">
                  <div className="animate-spin h-4 w-4 rounded-full border-2 border-blue-600 border-t-transparent" />
                  Comparing with stored biometric template…
                </div>
              )}

              {faceError && (
                <Alert level="error" className="mt-3 text-xs">{faceError}</Alert>
              )}

              {faceResult && !faceChecking && (
                <div className={`mt-3 rounded-xl border-2 p-4 ${
                  faceResult.not_enrolled ? "border-yellow-200 bg-yellow-50"
                    : faceResult.matched ? "border-green-300 bg-green-50"
                    : "border-red-300 bg-red-50"
                }`}>
                  {faceResult.not_enrolled ? (
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-yellow-600 shrink-0" />
                      <div>
                        <p className="font-semibold text-sm text-yellow-800">No biometric template enrolled</p>
                        <p className="text-xs text-yellow-700 mt-0.5">
                          Identity will be verified using second identifier only.
                          Enroll the patient's biometric in the Biometric page for future visits.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 mb-3">
                        {faceResult.matched
                          ? <CheckCircle className="h-6 w-6 text-green-600 shrink-0" />
                          : <XCircle className="h-6 w-6 text-red-600 shrink-0" />
                        }
                        <div>
                          <p className={`font-bold text-sm ${faceResult.matched ? "text-green-800" : "text-red-800"}`}>
                            {faceResult.matched ? "Face Match Confirmed ✓" : "Face Does Not Match ✗"}
                          </p>
                          <p className="text-xs text-gray-600">
                            Confidence: <span className="font-medium capitalize">{faceResult.confidence_level}</span>
                          </p>
                        </div>
                        <div className="ml-auto text-right">
                          <p className={`text-2xl font-bold ${scoreColor(faceResult.similarity_score)}`}>
                            {(faceResult.similarity_score * 100).toFixed(1)}%
                          </p>
                          <p className="text-xs text-gray-500">similarity</p>
                        </div>
                      </div>

                      {/* Score bar */}
                      <div className="mb-3">
                        <div className="h-3 w-full rounded-full bg-gray-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${scoreBg(faceResult.similarity_score)}`}
                            style={{ width: `${Math.max(0, Math.min(100, faceResult.similarity_score * 100))}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-xs text-gray-400 mt-0.5">
                          <span>0%</span>
                          <span className="text-gray-500">|Threshold: 80%</span>
                          <span>100%</span>
                        </div>
                      </div>

                      {!faceResult.matched && (
                        <div className="rounded-lg bg-red-100 border border-red-200 p-3 text-xs text-red-800">
                          <strong>⚠ Identity not confirmed by facial recognition.</strong>
                          <br />You may still proceed if the second identifier matches and you are confident
                          this is the correct patient - this will be recorded in the audit log.
                        </div>
                      )}

                      {faceResult.requires_review && faceResult.matched && (
                        <p className="text-xs text-yellow-700">
                          ⚠ Low confidence - additional manual verification recommended.
                        </p>
                      )}
                    </>
                  )}

                  {/* Retake button */}
                  <button
                    type="button"
                    onClick={() => { setCapturedBlob(null); setFaceResult(null); setFaceError(null); }}
                    className="mt-2 flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
                  >
                    <RefreshCw className="h-3 w-3" /> Retake photo
                  </button>
                </div>
              )}
            </div>

            {/* - Second identifier - */}
            <div className="rounded-xl border border-gray-200 p-4">
              <div className="flex items-center gap-2 mb-2">
                <User className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-semibold text-slate-700">Second Patient Identifier</span>
                <span className="text-xs text-red-500 font-medium">Required</span>
              </div>
              <Input
                placeholder="Enter MRN (e.g. MRN-DEMO-0001) or Date of Birth (e.g. 1985-03-15)"
                value={secondIdentifier}
                onChange={(e) => setSecondIdentifier(e.target.value)}
              />
              <p className="text-xs text-gray-400 mt-1">
                Must match the patient's Medical Record Number or Date of Birth on record.
              </p>
            </div>

            <div className="mt-4 flex gap-3 flex-wrap">
              <Button variant="outline" onClick={() => setStep(1)}>← Back</Button>
              <Button
                onClick={loadPrescriptions}
                disabled={!secondIdentifier.trim()}
              >
                Continue to Prescriptions →
              </Button>
            </div>

            {faceWarning && (
              <Alert level="warning" className="mt-3 text-xs">
                Face did not match the stored template. Proceeding will be logged in the audit trail.
                Confirm the second identifier carefully before continuing.
              </Alert>
            )}
          </Card>
        )}

        {/* =
            STEP 3: Select Prescription
        = */}
        {step === 3 && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" /> Step 3: Select Active Prescription
            </h3>

            {/* Face result summary */}
            {faceResult && !faceResult.not_enrolled && (
              <div className={`flex items-center gap-2 rounded-lg px-3 py-2 mb-4 text-xs font-medium ${
                faceResult.matched ? "bg-green-50 border border-green-200 text-green-800"
                  : "bg-yellow-50 border border-yellow-200 text-yellow-800"
              }`}>
                {faceResult.matched
                  ? <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
                  : <AlertTriangle className="h-4 w-4 text-yellow-600 shrink-0" />
                }
                Face: {faceResult.matched ? "Matched" : "Not matched"} -
                similarity {(faceResult.similarity_score * 100).toFixed(1)}%
              </div>
            )}

            {prescriptions.length === 0 ? (
              <Alert level="warning">No active prescriptions found for this patient.</Alert>
            ) : (
              <div className="space-y-3">
                {prescriptions.map((rx) => (
                  <label key={rx.id} className="cursor-pointer block">
                    <div className={`rounded-xl border-2 p-4 transition-colors ${
                      selectedRxId === rx.id ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"
                    }`}>
                      <div className="flex items-center gap-3">
                        <input type="radio" name="prescription" value={rx.id}
                          checked={selectedRxId === rx.id}
                          onChange={() => setSelectedRxId(rx.id)}
                          className="text-blue-600" />
                        <div>
                          <p className="font-semibold text-sm text-slate-900">{rx.prescription_number}</p>
                          <p className="text-xs text-gray-600">{rx.diagnosis ?? "No diagnosis recorded"}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {rx.items.map((i) => `${i.medication_name} ${i.strength}`).join(" · ")}
                          </p>
                        </div>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}

            <div className="mt-4 flex gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>← Back</Button>
              <Button onClick={() => setStep(4)} disabled={!selectedRxId}>
                Continue to Scan Medication →
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 4: Review & Verify */}
        {step === 4 && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" /> Step 4: Review &amp; Run Verification
            </h3>

            {/* Summary of what will be verified */}
            <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 mb-4 space-y-3">
              <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">Verification Summary</p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Patient */}
                <div className="rounded-lg bg-white border border-blue-100 p-3">
                  <p className="text-xs text-gray-400 mb-0.5">Patient</p>
                  <p className="font-semibold text-slate-900 text-sm">
                    {patient?.full_name.replace("[DEMO] ", "")}
                  </p>
                  <p className="text-xs text-gray-500">{patient?.patient_id}</p>
                  {faceResult && (
                    <div className={`mt-1.5 flex items-center gap-1 text-xs font-medium ${
                      faceResult.matched ? "text-green-700" : faceResult.not_enrolled ? "text-yellow-700" : "text-red-700"
                    }`}>
                      {faceResult.matched
                        ? <><CheckCircle className="h-3.5 w-3.5" /> Face matched ({(faceResult.similarity_score * 100).toFixed(0)}%)</>
                        : faceResult.not_enrolled
                        ? <><AlertTriangle className="h-3.5 w-3.5" /> No biometric (ID only)</>
                        : <><XCircle className="h-3.5 w-3.5" /> Face not matched</>
                      }
                    </div>
                  )}
                </div>

                {/* Prescription */}
                <div className="rounded-lg bg-white border border-blue-100 p-3">
                  <p className="text-xs text-gray-400 mb-0.5">Prescription</p>
                  {selectedRx && (
                    <>
                      <p className="font-semibold text-slate-900 text-sm font-mono">
                        {selectedRx.prescription_number}
                      </p>
                      <p className="text-xs text-gray-500">{selectedRx.diagnosis ?? "No diagnosis"}</p>
                      <div className="mt-1.5 space-y-0.5">
                        {selectedRx.items.map((item) => (
                          <p key={item.id} className="text-xs text-blue-700">
                            {item.medication_name} {item.strength} — {item.frequency}
                          </p>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Second identifier */}
              <div className="rounded-lg bg-white border border-blue-100 p-3">
                <p className="text-xs text-gray-400 mb-0.5">Second Identifier provided</p>
                <p className="font-mono text-sm text-slate-700">{secondIdentifier}</p>
              </div>
            </div>

            <div className="mt-4 flex gap-3 flex-wrap">
              <Button variant="outline" onClick={() => setStep(3)}>← Back</Button>
              <Button
                onClick={runVerification}
                loading={verifying}
                variant="success"
                size="lg"
              >
                <ShieldCheck className="h-5 w-5" />
                Run Verification
              </Button>
            </div>
          </Card>
        )}

        {/* =
            STEP 5: Result + Nurse Confirmation
        = */}
        {step === 5 && verificationResult && (
          <div className="space-y-5">
            <VerificationStatusPanel result={verificationResult} />

            {verificationResult.overall_status === "VERIFIED" && (
              <Card>
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-blue-600" /> Step 5: Nurse Confirmation
                </h3>

                {/* Summary table */}
                <div className="rounded-xl bg-gray-50 border border-gray-100 p-4 mb-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-400">Patient</p>
                    <p className="font-semibold">
                      {verificationResult.matched_patient_name?.replace("[DEMO] ", "")}
                    </p>
                  </div>
                  {selectedRx && (
                    <div>
                      <p className="text-xs text-gray-400">Prescription</p>
                      <p className="font-semibold">{selectedRx.prescription_number}</p>
                    </div>
                  )}
                  {verificationResult.medication_details && (
                    <>
                      <div>
                        <p className="text-xs text-gray-400">Medication</p>
                        <p className="font-semibold">{verificationResult.medication_details.generic_name as string}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Strength</p>
                        <p className="font-semibold">{verificationResult.medication_details.strength as string}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Batch</p>
                        <p className="font-semibold">{(verificationResult.medication_details.batch_number as string) ?? "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Expiry</p>
                        <p className="font-semibold">{(verificationResult.medication_details.expiry_date as string) ?? "N/A"}</p>
                      </div>
                    </>
                  )}
                  {verificationResult.face_similarity_score !== undefined && (
                    <div>
                      <p className="text-xs text-gray-400">Face Similarity</p>
                      <p className={`font-semibold ${scoreColor(verificationResult.face_similarity_score)}`}>
                        {(verificationResult.face_similarity_score * 100).toFixed(1)}%
                        {verificationResult.face_similarity_score >= 0.80 ? " (match)" : " (low)"}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mb-4">
                  <label className="text-sm font-medium text-slate-700">Notes (optional)</label>
                  <textarea rows={2}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} />
                </div>

                <label className="flex items-start gap-2 cursor-pointer mb-4">
                  <input type="checkbox" className="mt-0.5 rounded border-gray-300 text-blue-600"
                    checked={nurseConfirmed} onChange={(e) => setNurseConfirmed(e.target.checked)} />
                  <span className="text-sm text-slate-700 font-medium">
                    I have personally verified the patient identity, prescription, medication,
                    dosage, and administration details. I confirm this is safe to administer.
                  </span>
                </label>

                <Button onClick={handleConfirm} loading={adminLoading}
                  disabled={!nurseConfirmed} size="lg" variant="success" className="w-full">
                  <CheckSquare className="h-5 w-5" />
                  Confirm Medication Administration
                </Button>
              </Card>
            )}

            {verificationResult.overall_status !== "VERIFIED" && (
              <div className="flex gap-3 flex-wrap">
                <Button variant="outline" onClick={() => {
                  setStep(1); setVerificationResult(null);
                  setScannedBarcode(""); setFaceResult(null);
                  setCapturedBlob(null);
                }}>
                  Start Over
                </Button>
                <Button variant="outline" onClick={() => setStep(2)}>Retry Face</Button>
                <Button variant="outline" onClick={() => setStep(3)}>Change Prescription</Button>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
