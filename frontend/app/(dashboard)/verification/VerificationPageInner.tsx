"use client";

import { useEffect, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import { WebcamCapture } from "@/components/biometric/WebcamCapture";
import { BarcodeScanner } from "@/components/scanner/BarcodeScanner";
import { VerificationStatusPanel } from "@/components/verification/VerificationStatusPanel";
import { patientApi, prescriptionApi, verificationApi, administrationApi } from "@/services/api";
import type { Patient, Prescription, VerificationResult } from "@/types";
import { toast } from "sonner";
import { User, FileText, Package, ShieldCheck, CheckSquare } from "lucide-react";
import { v4 as uuidv4 } from "uuid";

type Step = 1 | 2 | 3 | 4 | 5;

const STEPS = [
  { id: 1, label: "Select Patient", icon: <User className="h-4 w-4" /> },
  { id: 2, label: "Identity Check", icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 3, label: "Prescription", icon: <FileText className="h-4 w-4" /> },
  { id: 4, label: "Scan Medication", icon: <Package className="h-4 w-4" /> },
  { id: 5, label: "Confirm", icon: <CheckSquare className="h-4 w-4" /> },
];

export default function VerificationPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const prePatientId = searchParams.get("patient_id") ?? "";

  const [step, setStep] = useState<Step>(1);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [patientSearch, setPatientSearch] = useState(prePatientId);
  const [secondIdentifier, setSecondIdentifier] = useState("");
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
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

  const loadPrescriptions = async () => {
    if (!patient) return;
    try {
      const res = await prescriptionApi.list({ patient_id: patient.id, status: "active" });
      setPrescriptions(res.data);
      if (res.data.length === 1) setSelectedRxId(res.data[0].id);
      setStep(3);
    } catch { setError("Failed to load prescriptions."); }
  };

  const handleBarcodeScan = (barcode: string) => {
    setScannedBarcode(barcode);
    toast.info(`Barcode scanned: ${barcode}`);
  };

  const runVerification = async () => {
    if (!patient || !selectedRxId || !scannedBarcode || !secondIdentifier) {
      setError("All fields are required for verification.");
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const res = await verificationApi.threeWay(
        patient.id,
        secondIdentifier,
        selectedRxId,
        scannedBarcode,
        capturedBlob ?? undefined
      );
      setVerificationResult(res.data);
      setStep(5);
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Verification failed.");
    } finally {
      setVerifying(false);
    }
  };

  const handleConfirmAdministration = async () => {
    if (!verificationResult || !patient || !selectedRxId) return;
    if (verificationResult.overall_status !== "VERIFIED") {
      toast.error("Cannot administer â€” verification did not pass.");
      return;
    }

    const selectedRx = prescriptions.find((r) => r.id === selectedRxId);
    if (!selectedRx?.items[0]) return;

    setAdminLoading(true);
    try {
      await administrationApi.confirm({
        verification_session_id: verificationResult.verification_id,
        patient_id: patient.id,
        prescription_id: selectedRxId,
        prescription_item_id: selectedRx.items[0].id,
        medication_id: verificationResult.medication_details?.id as string ?? "",
        dosage_given: selectedRx.items[0].dosage,
        route_given: selectedRx.items[0].route,
        nurse_confirmation_text:
          "I have checked the patient, prescription, medication, dosage, and administration details.",
        idempotency_key: uuidv4(),
        notes: adminNotes,
      });
      toast.success("Medication administration recorded successfully.");
      router.push("/dashboard/administration");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? "Administration record failed.");
    } finally {
      setAdminLoading(false);
    }
  };

  const selectedRx = prescriptions.find((r) => r.id === selectedRxId);

  return (
    <DashboardShell title="Three-Way Medication Verification">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Step indicator */}
        <div className="flex items-center justify-between">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  step > s.id
                    ? "bg-green-600 text-white"
                    : step === s.id
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-400"
                }`}
              >
                {step > s.id ? "âœ“" : s.id}
              </div>
              <span
                className={`hidden sm:block text-xs font-medium ${
                  step === s.id ? "text-blue-700" : "text-gray-400"
                }`}
              >
                {s.label}
              </span>
              {i < STEPS.length - 1 && (
                <div className="h-px w-6 bg-gray-200 mx-1 hidden sm:block" />
              )}
            </div>
          ))}
        </div>

        {error && <Alert level="error">{error}</Alert>}

        {/* Step 1: Patient selection */}
        {step === 1 && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <User className="h-5 w-5 text-blue-600" /> Step 1: Select Patient
            </h3>
            <div className="flex gap-2">
              <Input
                placeholder="Patient ID, MRN or name"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchPatient()}
              />
              <Button onClick={searchPatient}>Find</Button>
            </div>
            {patient && (
              <div className="mt-4 rounded-lg bg-blue-50 border border-blue-200 p-4">
                <p className="font-semibold text-blue-900">{patient.full_name.replace("[DEMO] ", "")}</p>
                <p className="text-sm text-blue-700">
                  ID: {patient.patient_id} Â· MRN: {patient.medical_record_number}
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  DOB: {patient.date_of_birth} Â· Blood: {patient.blood_group ?? "Unknown"}
                </p>
              </div>
            )}
            <div className="mt-4">
              <Button onClick={() => setStep(2)} disabled={!patient}>
                Continue to Identity Check
              </Button>
            </div>
          </Card>
        )}

        {/* Step 2: Identity verification */}
        {step === 2 && patient && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" /> Step 2: Patient Identity Check
            </h3>
            <Alert level="info" className="mb-4 text-xs">
              Facial recognition is assistive only. A <strong>second identifier</strong> (MRN or
              date of birth) is required. Final authorization requires nurse confirmation.
            </Alert>

            <WebcamCapture
              onCapture={(blob) => setCapturedBlob(blob)}
              status={capturedBlob ? "Image captured" : "Position face in oval"}
            />

            <div className="mt-4">
              <Input
                label="Second Patient Identifier (MRN or Date of Birth)"
                placeholder="e.g. MRN-DEMO-0001 or 1985-03-15"
                value={secondIdentifier}
                onChange={(e) => setSecondIdentifier(e.target.value)}
              />
              <p className="text-xs text-gray-400 mt-1">
                Required. Must match patient record.
              </p>
            </div>
            <div className="mt-4 flex gap-3">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button
                onClick={loadPrescriptions}
                disabled={!secondIdentifier.trim()}
              >
                Continue to Prescriptions
              </Button>
            </div>
          </Card>
        )}

        {/* Step 3: Prescription */}
        {step === 3 && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" /> Step 3: Select Active Prescription
            </h3>
            {prescriptions.length === 0 ? (
              <Alert level="warning">No active prescriptions found for this patient.</Alert>
            ) : (
              <div className="space-y-3">
                {prescriptions.map((rx) => (
                  <label key={rx.id} className="cursor-pointer">
                    <div
                      className={`rounded-lg border-2 p-4 transition-colors ${
                        selectedRxId === rx.id
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="prescription"
                          value={rx.id}
                          checked={selectedRxId === rx.id}
                          onChange={() => setSelectedRxId(rx.id)}
                          className="text-blue-600"
                        />
                        <div>
                          <p className="font-semibold text-sm text-slate-900">
                            {rx.prescription_number}
                          </p>
                          <p className="text-xs text-gray-600">{rx.diagnosis ?? "No diagnosis recorded"}</p>
                          <p className="text-xs text-gray-500">
                            Items: {rx.items.map((i) => i.medication_name).join(", ")}
                          </p>
                        </div>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
            <div className="mt-4 flex gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button
                onClick={() => setStep(4)}
                disabled={!selectedRxId}
              >
                Continue to Scan Medication
              </Button>
            </div>
          </Card>
        )}

        {/* Step 4: Medication scan */}
        {step === 4 && (
          <Card>
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600" /> Step 4: Scan Medication
            </h3>
            <Alert level="info" className="mb-4 text-xs">
              A barcode identifies a medication product. It does not confirm it is prescribed to
              this patient â€” that is verified by the backend.
            </Alert>

            <BarcodeScanner onScan={handleBarcodeScan} />

            {scannedBarcode && (
              <div className="mt-3 rounded-lg bg-green-50 border border-green-200 p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-green-800">Barcode captured</p>
                  <p className="text-xs font-mono text-green-700">{scannedBarcode}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setScannedBarcode("")}
                >
                  Clear
                </Button>
              </div>
            )}

            {selectedRx && (
              <div className="mt-3 rounded-lg bg-gray-50 border border-gray-200 p-3">
                <p className="text-xs font-semibold text-gray-600 uppercase mb-1">Expected Prescription Items</p>
                {selectedRx.items.map((item) => (
                  <p key={item.id} className="text-sm text-slate-700">
                    {item.medication_name} â€” {item.strength} â€” {item.dosage} â€” {item.route}
                  </p>
                ))}
              </div>
            )}

            <div className="mt-4 flex gap-3">
              <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
              <Button
                onClick={runVerification}
                loading={verifying}
                disabled={!scannedBarcode}
                variant="success"
              >
                <ShieldCheck className="h-4 w-4" />
                Run Three-Way Verification
              </Button>
            </div>
          </Card>
        )}

        {/* Step 5: Verification result + confirmation */}
        {step === 5 && verificationResult && (
          <div className="space-y-5">
            <VerificationStatusPanel result={verificationResult} />

            {verificationResult.overall_status === "VERIFIED" && (
              <Card>
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-blue-600" />
                  Step 5: Nurse Confirmation
                </h3>

                {/* Summary */}
                <div className="rounded-lg bg-gray-50 border border-gray-100 p-4 space-y-2 mb-4 text-sm">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-xs text-gray-500">Patient</span>
                      <p className="font-medium">{verificationResult.matched_patient_name?.replace("[DEMO] ", "")}</p>
                    </div>
                    {selectedRx && (
                      <div>
                        <span className="text-xs text-gray-500">Prescription</span>
                        <p className="font-medium">{selectedRx.prescription_number}</p>
                      </div>
                    )}
                    {verificationResult.medication_details && (
                      <>
                        <div>
                          <span className="text-xs text-gray-500">Medication</span>
                          <p className="font-medium">
                            {verificationResult.medication_details.generic_name as string}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-gray-500">Strength</span>
                          <p className="font-medium">
                            {verificationResult.medication_details.strength as string}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-gray-500">Batch</span>
                          <p className="font-medium">
                            {(verificationResult.medication_details.batch_number as string) ?? "N/A"}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-gray-500">Expiry</span>
                          <p className="font-medium">
                            {(verificationResult.medication_details.expiry_date as string) ?? "N/A"}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="mb-4">
                  <label className="text-sm font-medium text-slate-700">Administration Notes (optional)</label>
                  <textarea
                    rows={2}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Any additional notesâ€¦"
                  />
                </div>

                <label className="flex items-start gap-2 cursor-pointer mb-4">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-gray-300 text-blue-600"
                    checked={nurseConfirmed}
                    onChange={(e) => setNurseConfirmed(e.target.checked)}
                  />
                  <span className="text-sm text-slate-700 font-medium">
                    I have checked the patient, prescription, medication, dosage, and
                    administration details. I confirm this is correct and safe to administer.
                  </span>
                </label>

                <Button
                  onClick={handleConfirmAdministration}
                  loading={adminLoading}
                  disabled={!nurseConfirmed}
                  size="lg"
                  variant="success"
                  className="w-full"
                >
                  <CheckSquare className="h-5 w-5" />
                  Confirm Medication Administration
                </Button>
              </Card>
            )}

            {verificationResult.overall_status !== "VERIFIED" && (
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => { setStep(1); setVerificationResult(null); setScannedBarcode(""); }}>
                  Start Over
                </Button>
                <Button variant="outline" onClick={() => setStep(4)}>
                  Retry Scan
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

