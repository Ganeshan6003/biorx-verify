"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { PatientQRCode } from "@/components/ui/PatientQRCode";
import { patientApi, prescriptionApi } from "@/services/api";
import { patientService, prescriptionService } from "@/services/dataService";
import type { Patient, PatientAllergy, Prescription } from "@/types";
import { formatDate } from "@/utils/format";
import { Fingerprint, FileText, AlertTriangle, User, QrCode } from "lucide-react";

type TabId = "info" | "allergies" | "prescriptions" | "qr";

export default function PatientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [allergies, setAllergies] = useState<PatientAllergy[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [tab, setTab] = useState<TabId>("info");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      patientService.get(id),
      patientService.getAllergies(id),
      prescriptionService.list({ patient_id: id }),
    ])
      .then(([p, a, rx]) => {
        setPatient(p);
        setAllergies(a);
        setPrescriptions(Array.isArray(rx) ? rx : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <DashboardShell title="Patient Profile">
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin h-8 w-8 rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      </DashboardShell>
    );
  }

  if (!patient) {
    return (
      <DashboardShell title="Patient Profile">
        <Alert level="error">Patient not found.</Alert>
      </DashboardShell>
    );
  }

  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "info",          label: "Personal Info" },
    { id: "allergies",     label: "Allergies",     count: allergies.length },
    { id: "prescriptions", label: "Prescriptions", count: prescriptions.length },
    { id: "qr",            label: "QR Code" },
  ];

  return (
    <DashboardShell title="Patient Profile">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Profile header */}
        <Card>
          <div className="flex items-start gap-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-blue-700 text-2xl font-bold shrink-0">
              {patient.full_name.replace("[DEMO] ", "").charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-xl font-bold text-slate-900">
                  {patient.full_name.replace("[DEMO] ", "")}
                </h2>
                <Badge variant={patient.is_active ? "success" : "danger"}>
                  {patient.is_active ? "Active" : "Inactive"}
                </Badge>
                {patient.biometric_enrolled && (
                  <Badge variant="info">Biometric Enrolled</Badge>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-4 text-sm text-gray-600">
                <span><strong>ID:</strong> {patient.patient_id}</span>
                <span><strong>MRN:</strong> {patient.medical_record_number}</span>
                <span><strong>DOB:</strong> {formatDate(patient.date_of_birth)}</span>
                {patient.blood_group && <span><strong>Blood:</strong> {patient.blood_group}</span>}
              </div>
              {allergies.length > 0 && (
                <div className="mt-2">
                  <Alert level="warning" className="py-2 text-xs">
                    <strong>⚠ Known Allergies:</strong>{" "}
                    {allergies.map((a) => a.allergen).join(", ")}
                  </Alert>
                </div>
              )}
            </div>
            <div className="flex gap-2 shrink-0 flex-wrap">
              <Link href={`/dashboard/biometric?patient_id=${patient.id}`}>
                <Button variant="outline" size="sm">
                  <Fingerprint className="h-4 w-4" />Biometric
                </Button>
              </Link>
              <Link href={`/dashboard/verification?patient_id=${patient.id}`}>
                <Button size="sm">Verify &amp; Administer</Button>
              </Link>
            </div>
          </div>
        </Card>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex gap-6 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                  tab === t.id
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                {t.id === "qr" && <QrCode className="h-3.5 w-3.5" />}
                {t.label}
                {t.count !== undefined && (
                  <span className="ml-1 rounded-full bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab: Personal Info */}
        {tab === "info" && (
          <Card>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                ["Gender", patient.gender ?? "—"],
                ["Phone", patient.phone ?? "—"],
                ["Address", patient.address ?? "—"],
                ["Emergency Contact", patient.emergency_contact_name ?? "—"],
                ["Emergency Phone", patient.emergency_contact_phone ?? "—"],
                ["Hospital Reg. No.", patient.hospital_registration_number ?? "—"],
                ["Existing Conditions", patient.existing_conditions ?? "None recorded"],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{label}</dt>
                  <dd className="mt-0.5 text-sm text-slate-800">{value}</dd>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Tab: Allergies */}
        {tab === "allergies" && (
          <Card>
            {allergies.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">No allergies recorded</p>
            ) : (
              <div className="space-y-3">
                {allergies.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-red-100 bg-red-50 p-3"
                  >
                    <div>
                      <p className="font-semibold text-sm text-red-800">{a.allergen}</p>
                      {a.reaction && (
                        <p className="text-xs text-red-700 mt-0.5">Reaction: {a.reaction}</p>
                      )}
                      {a.notes && <p className="text-xs text-red-600 mt-0.5">{a.notes}</p>}
                    </div>
                    <Badge
                      variant={
                        a.severity === "life_threatening" || a.severity === "severe"
                          ? "danger"
                          : a.severity === "moderate"
                          ? "warning"
                          : "neutral"
                      }
                    >
                      {a.severity.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Tab: Prescriptions */}
        {tab === "prescriptions" && (
          <Card className="p-0">
            {prescriptions.length === 0 ? (
              <p className="text-sm text-gray-400 py-8 text-center">No prescriptions found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      {["Rx Number", "Status", "Start Date", "End Date", "Items", "Actions"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {prescriptions.map((rx) => (
                      <tr key={rx.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs text-blue-700">{rx.prescription_number}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              rx.status === "active" ? "success"
                                : rx.status === "discontinued" || rx.status === "cancelled" ? "danger"
                                : "neutral"
                            }
                          >
                            {rx.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-gray-600">{formatDate(rx.start_date)}</td>
                        <td className="px-4 py-3 text-gray-600">{rx.end_date ? formatDate(rx.end_date) : "—"}</td>
                        <td className="px-4 py-3">{rx.items.length}</td>
                        <td className="px-4 py-3">
                          <Link href={`/dashboard/prescriptions/${rx.id}`}>
                            <Button variant="ghost" size="sm">View</Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

        {/* Tab: QR Code */}
        {tab === "qr" && (
          <Card>
            <div className="text-center mb-5">
              <h3 className="font-semibold text-slate-900 text-lg">Patient QR Code</h3>
              <p className="text-sm text-gray-500 mt-1">
                Scan this QR code with any device to instantly view full patient details.
                Staff login is required to view the information.
              </p>
            </div>

            <div className="flex justify-center">
              <PatientQRCode
                patientId={patient.id}
                patientName={patient.full_name.replace("[DEMO] ", "")}
                patientPid={patient.patient_id}
              />
            </div>

            <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs text-blue-800">
              <p className="font-semibold mb-1">How to use the QR code</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>Print the QR code and attach it to the patient's wristband or file.</li>
                <li>Any nurse or doctor scans the QR using a phone or the <strong>Scan QR</strong> page.</li>
                <li>The system opens a full patient detail page — allergies, prescriptions, administration history.</li>
                <li>Staff must be logged in to view the details.</li>
              </ol>
            </div>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
