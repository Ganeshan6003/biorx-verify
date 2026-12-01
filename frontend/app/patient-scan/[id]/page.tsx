"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { patientApi } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { formatDate, formatDateTime } from "@/utils/format";
import {
  User, Stethoscope, AlertTriangle, FileText,
  Activity, Fingerprint, ShieldCheck, ArrowLeft,
  Heart, Phone, MapPin, Droplets, Calendar,
  CheckCircle, XCircle, Clock,
} from "lucide-react";
import Link from "next/link";

interface FullDetails {
  patient: any;
  allergies: any[];
  prescriptions: any[];
  recent_administrations: any[];
}

function SectionCard({ title, icon, children, className = "" }: {
  title: string; icon: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={`bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden ${className}`}>
      <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-gray-100 bg-gray-50">
        <span className="text-blue-600">{icon}</span>
        <h3 className="font-semibold text-slate-800 text-sm">{title}</h3>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

export default function PatientScanPage() {
  const { id } = useParams<{ id: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [details, setDetails] = useState<FullDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      // Redirect to login, come back after
      router.replace(`/login?redirect=/patient-scan/${id}`);
      return;
    }
    if (!id) return;
    patientApi
      .getFullDetails(id)
      .then((r) => setDetails(r.data))
      .catch((e) => {
        setError(e?.response?.data?.detail ?? "Failed to load patient details.");
      })
      .finally(() => setLoading(false));
  }, [id, user, authLoading, router]);

  if (authLoading || (loading && !error)) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-10 w-10 rounded-full border-4 border-blue-600 border-t-transparent mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading patient details…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <Alert level="error" title="Could not load patient">{error}</Alert>
          <div className="mt-4 text-center">
            <Link href="/dashboard/patients">
              <Button variant="outline"><ArrowLeft className="h-4 w-4" />Back to Patients</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!details) return null;

  const { patient, allergies, prescriptions, recent_administrations } = details;
  const name = patient.full_name.replace("[DEMO] ", "");
  const activePrescriptions = prescriptions.filter((rx: any) => rx.status === "active");
  const hasAllergies = allergies.length > 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-blue-600" />
            <span className="font-bold text-slate-800 text-sm">BioRx-Verify</span>
            <span className="text-gray-300">|</span>
            <span className="text-xs text-gray-500">Patient QR Scan</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/dashboard/patients/${patient.id}`}>
              <Button size="sm" variant="outline">
                <FileText className="h-3.5 w-3.5" /> Full Profile
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">

        {/* ── Patient Identity Card ──────────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-blue-700 to-blue-500 px-6 py-5 text-white">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 text-white text-2xl font-bold shrink-0">
                {name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-bold">{name}</h1>
                  {!patient.is_active && (
                    <span className="rounded-full bg-red-500/80 px-2 py-0.5 text-xs font-medium">Inactive</span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-sm text-blue-100">
                  <span className="font-mono">{patient.patient_id}</span>
                  <span>MRN: {patient.medical_record_number}</span>
                </div>
              </div>
            </div>

            {/* Quick health flags */}
            <div className="mt-4 flex flex-wrap gap-2">
              {patient.blood_group && (
                <div className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
                  <Droplets className="h-3 w-3" />{patient.blood_group}
                </div>
              )}
              {patient.biometric_enrolled && (
                <div className="flex items-center gap-1.5 rounded-full bg-green-500/30 px-3 py-1 text-xs font-medium">
                  <Fingerprint className="h-3 w-3" />Biometric Enrolled
                </div>
              )}
              {hasAllergies && (
                <div className="flex items-center gap-1.5 rounded-full bg-red-500/30 px-3 py-1 text-xs font-medium text-red-100">
                  <AlertTriangle className="h-3 w-3" />{allergies.length} Known Allerg{allergies.length === 1 ? "y" : "ies"}
                </div>
              )}
              {activePrescriptions.length > 0 && (
                <div className="flex items-center gap-1.5 rounded-full bg-purple-500/30 px-3 py-1 text-xs font-medium">
                  <FileText className="h-3 w-3" />{activePrescriptions.length} Active Rx
                </div>
              )}
            </div>
          </div>

          {/* Personal details grid */}
          <div className="px-6 py-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 text-sm">
            <div>
              <p className="text-xs text-gray-400 flex items-center gap-1"><Calendar className="h-3 w-3" /> Date of Birth</p>
              <p className="font-medium text-slate-800">{formatDate(patient.date_of_birth)}</p>
            </div>
            {patient.gender && (
              <div>
                <p className="text-xs text-gray-400 flex items-center gap-1"><User className="h-3 w-3" /> Gender</p>
                <p className="font-medium text-slate-800 capitalize">{patient.gender}</p>
              </div>
            )}
            {patient.phone && (
              <div>
                <p className="text-xs text-gray-400 flex items-center gap-1"><Phone className="h-3 w-3" /> Phone</p>
                <p className="font-medium text-slate-800">{patient.phone}</p>
              </div>
            )}
            {patient.address && (
              <div className="col-span-2">
                <p className="text-xs text-gray-400 flex items-center gap-1"><MapPin className="h-3 w-3" /> Address</p>
                <p className="font-medium text-slate-800">{patient.address}</p>
              </div>
            )}
            {patient.emergency_contact_name && (
              <div>
                <p className="text-xs text-gray-400">Emergency Contact</p>
                <p className="font-medium text-slate-800">{patient.emergency_contact_name}</p>
                {patient.emergency_contact_phone && (
                  <p className="text-xs text-gray-500">{patient.emergency_contact_phone}</p>
                )}
              </div>
            )}
            {patient.existing_conditions && (
              <div className="col-span-2 sm:col-span-3">
                <p className="text-xs text-gray-400 flex items-center gap-1"><Heart className="h-3 w-3" /> Existing Conditions</p>
                <p className="font-medium text-slate-800">{patient.existing_conditions}</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Allergies ─────────────────────────────────────────────── */}
        <SectionCard title="Known Allergies" icon={<AlertTriangle className="h-4 w-4" />}>
          {allergies.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-2">No known allergies recorded</p>
          ) : (
            <div className="space-y-2">
              {allergies.map((a: any, i: number) => (
                <div
                  key={i}
                  className={`flex items-start justify-between gap-3 rounded-xl p-3 border ${
                    a.severity === "life_threatening" || a.severity === "severe"
                      ? "bg-red-50 border-red-200"
                      : a.severity === "moderate"
                      ? "bg-yellow-50 border-yellow-200"
                      : "bg-gray-50 border-gray-100"
                  }`}
                >
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{a.allergen}</p>
                    {a.reaction && <p className="text-xs text-gray-600 mt-0.5">Reaction: {a.reaction}</p>}
                  </div>
                  <Badge
                    variant={
                      a.severity === "life_threatening" ? "danger"
                        : a.severity === "severe" ? "danger"
                        : a.severity === "moderate" ? "warning"
                        : "neutral"
                    }
                    className="shrink-0 capitalize text-xs"
                  >
                    {a.severity.replace("_", " ")}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* ── Active Prescriptions ───────────────────────────────────── */}
        <SectionCard title="Active Prescriptions" icon={<FileText className="h-4 w-4" />}>
          {activePrescriptions.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-2">No active prescriptions</p>
          ) : (
            <div className="space-y-3">
              {activePrescriptions.map((rx: any) => (
                <div key={rx.id} className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                    <div>
                      <p className="font-mono text-xs text-blue-600">{rx.prescription_number}</p>
                      {rx.diagnosis && <p className="text-sm font-medium text-slate-800">{rx.diagnosis}</p>}
                    </div>
                    <div className="flex gap-2 text-xs text-gray-500">
                      {rx.start_date && <span>From {formatDate(rx.start_date)}</span>}
                      {rx.end_date && <span>→ {formatDate(rx.end_date)}</span>}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {rx.items.map((item: any, j: number) => (
                      <div key={j} className="flex items-center gap-2 text-sm bg-white rounded-lg px-3 py-2">
                        <Stethoscope className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                        <span className="font-medium text-slate-800">{item.medication_name}</span>
                        <span className="text-gray-500">—</span>
                        <span className="text-gray-600">{item.strength}</span>
                        <span className="text-gray-400 text-xs">({item.frequency})</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* ── Past Prescriptions ─────────────────────────────────────── */}
        {prescriptions.filter((rx: any) => rx.status !== "active").length > 0 && (
          <SectionCard title="Past Prescriptions" icon={<Clock className="h-4 w-4" />}>
            <div className="space-y-2">
              {prescriptions.filter((rx: any) => rx.status !== "active").map((rx: any) => (
                <div key={rx.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50 px-4 py-2.5">
                  <div>
                    <p className="font-mono text-xs text-gray-500">{rx.prescription_number}</p>
                    <p className="text-sm text-slate-700">{rx.diagnosis ?? "—"}</p>
                    <p className="text-xs text-gray-400">{rx.items.map((i: any) => i.medication_name).join(", ")}</p>
                  </div>
                  <Badge variant={rx.status === "completed" ? "success" : rx.status === "discontinued" ? "danger" : "neutral"}>
                    {rx.status}
                  </Badge>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {/* ── Recent Administrations ─────────────────────────────────── */}
        <SectionCard title="Recent Medication Administrations" icon={<Activity className="h-4 w-4" />}>
          {recent_administrations.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-2">No administration records</p>
          ) : (
            <div className="space-y-2">
              {recent_administrations.map((adm: any, i: number) => (
                <div key={i} className="flex items-center gap-3 rounded-lg border border-gray-100 px-4 py-2.5 text-sm">
                  {adm.status === "administered"
                    ? <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                    : <XCircle className="h-4 w-4 text-red-400 shrink-0" />
                  }
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-700">
                      <strong>{adm.dosage_given}</strong> via <span className="capitalize">{adm.route_given}</span>
                    </p>
                    <p className="text-xs text-gray-400">{formatDateTime(adm.administered_at)}</p>
                  </div>
                  <Badge variant={adm.status === "administered" ? "success" : "warning"} className="shrink-0 text-xs capitalize">
                    {adm.status.replace("_", " ")}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* ── Footer note ────────────────────────────────────────────── */}
        <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-xs text-amber-800">
          <p className="font-semibold mb-1">⚠ Clinical Information Notice</p>
          <p>
            This page is for authorised clinical staff only. The information displayed
            is derived from verified hospital records. Do not share or screenshot this
            page. All access is logged in the audit trail.
          </p>
        </div>

        <div className="pb-6" />
      </div>
    </div>
  );
}
