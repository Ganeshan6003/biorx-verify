"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { patientApi } from "@/services/api";
import { patientService } from "@/services/dataService";
import type { Patient } from "@/types";
import { Search, UserPlus, Eye, Fingerprint, QrCode } from "lucide-react";
import { formatDate } from "@/utils/format";

export default function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchPatients = (q?: string) => {
    setLoading(true);
    patientService
      .list({ search: q })
      .then((data) => setPatients(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPatients(search);
  };

  return (
    <DashboardShell title="Patient Management">
      <div className="space-y-5">
        {/* Header actions */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1 max-w-md">
            <Input
              placeholder="Search by name, ID or MRN…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Button type="submit" variant="outline" size="md">
              Search
            </Button>
          </form>
          <Link href="/dashboard/patients/register">
            <Button size="md">
              <UserPlus className="h-4 w-4" />
              Register Patient
            </Button>
          </Link>
          <Link href="/dashboard/patients/scan">
            <Button size="md" variant="outline">
              <QrCode className="h-4 w-4" />
              Scan QR
            </Button>
          </Link>
          <Link href="/dashboard/patients/face-search">
            <Button size="md" variant="outline">
              <Fingerprint className="h-4 w-4" />
              Find by Face
            </Button>
          </Link>
        </div>

        {/* Table */}
        <Card className="p-0 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="animate-spin h-6 w-6 rounded-full border-4 border-blue-600 border-t-transparent" />
            </div>
          ) : patients.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="font-medium">No patients found</p>
              <p className="text-sm mt-1">Register a patient to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {["Patient ID", "Name", "DOB", "MRN", "Blood Group", "Biometric", "Status", "Actions"].map(
                      (h) => (
                        <th
                          key={h}
                          className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide"
                        >
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {patients.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-blue-700">{p.patient_id}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {p.full_name.replace("[DEMO] ", "")}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{formatDate(p.date_of_birth)}</td>
                      <td className="px-4 py-3 font-mono text-xs">{p.medical_record_number}</td>
                      <td className="px-4 py-3">{p.blood_group ?? "—"}</td>
                      <td className="px-4 py-3">
                        <Badge variant={p.biometric_enrolled ? "success" : "neutral"}>
                          {p.biometric_enrolled ? "Enrolled" : "Not enrolled"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={p.is_active ? "success" : "danger"}>
                          {p.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link href={`/dashboard/patients/${p.id}`}>
                            <Button variant="ghost" size="sm">
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </Button>
                          </Link>
                          <Link href={`/dashboard/patients/${p.id}?tab=qr`}>
                            <Button variant="outline" size="sm" title="View QR Code">
                              <QrCode className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                          <Link href={`/dashboard/biometric?patient_id=${p.id}`}>
                            <Button variant="outline" size="sm" title="Biometric">
                              <Fingerprint className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}
