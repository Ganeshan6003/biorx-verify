"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { prescriptionApi, patientApi } from "@/services/api";
import { prescriptionService, patientService } from "@/services/dataService";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Plus, Trash2, Search } from "lucide-react";
import type { Patient } from "@/types";

const itemSchema = z.object({
  medication_name: z.string().min(1, "Required"),
  generic_name: z.string().optional(),
  dosage: z.string().min(1, "Required"),
  strength: z.string().min(1, "Required"),
  route: z.string().min(1, "Required"),
  frequency: z.string().min(1, "Required"),
  duration_days: z.coerce.number().optional(),
  quantity: z.coerce.number().optional(),
  special_instructions: z.string().optional(),
});

const schema = z.object({
  patient_uuid: z.string().min(1, "Patient is required"),
  diagnosis: z.string().optional(),
  notes: z.string().optional(),
  start_date: z.string().min(1, "Required"),
  end_date: z.string().optional(),
  items: z.array(itemSchema).min(1, "Add at least one medication item"),
});

type FormData = z.infer<typeof schema>;

const routeOptions = [
  { value: "oral", label: "Oral" },
  { value: "intravenous", label: "Intravenous" },
  { value: "intramuscular", label: "Intramuscular" },
  { value: "subcutaneous", label: "Subcutaneous" },
  { value: "topical", label: "Topical" },
  { value: "inhalation", label: "Inhalation" },
  { value: "sublingual", label: "Sublingual" },
  { value: "other", label: "Other" },
];

export default function NewPrescriptionPage() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const prePatientId = searchParams?.get("patient_id") ?? "";

  const [error, setError] = useState<string | null>(null);
  const [patientSearch, setPatientSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [searching, setSearching] = useState(false);

  const { register, control, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      items: [{ medication_name: "", generic_name: "", dosage: "", strength: "", route: "oral", frequency: "" }],
      start_date: new Date().toISOString().split("T")[0],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  // Pre-load patient from URL param
  useEffect(() => {
    if (!prePatientId) return;
    patientService.get(prePatientId).then((p) => {
      setSelectedPatient(p);
      setValue("patient_uuid", p.id);
    }).catch(() => {});
  }, [prePatientId, setValue]);

  const searchPatient = async () => {
    if (!patientSearch.trim()) return;
    setSearching(true);
    try {
      const r = await patientService.get(patientSearch.trim());
      setSelectedPatient(r);
      setValue("patient_uuid", r.id);
    } catch {
      try {
        const results = await patientService.list({ search: patientSearch.trim() });
        if (results.length > 0) {
          setSelectedPatient(results[0]);
          setValue("patient_uuid", results[0].id);
        } else {
          toast.error("Patient not found.");
        }
      } catch {
        toast.error("Search failed.");
      }
    } finally { setSearching(false); }
  };

  const onSubmit = async (data: FormData) => {
    setError(null);
    try {
      const res = await prescriptionService.create({
        patient_id: data.patient_uuid,
        hospital_id: user?.hospital_id ?? "00000000-0000-0000-0000-000000000001",
        diagnosis: data.diagnosis,
        notes: data.notes,
        start_date: data.start_date,
        end_date: data.end_date || undefined,
        items: data.items,
      });
      toast.success(`Prescription ${res.prescription_number} created.`);
      router.push(`/dashboard/prescriptions/${res.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Failed to create prescription.");
    }
  };

  return (
    <DashboardShell title="Create Prescription">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Patient selector */}
        <Card>
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Select Patient *</h3>
          <div className="flex gap-2">
            <Input
              placeholder="Search by name, Patient ID or MRNâ€¦"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchPatient()}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Button type="button" variant="outline" onClick={searchPatient} loading={searching}>
              Find
            </Button>
          </div>

          {selectedPatient && (
            <div className="mt-3 rounded-lg bg-blue-50 border border-blue-200 p-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm text-blue-900">
                  {selectedPatient.full_name.replace("[DEMO] ", "")}
                </p>
                <p className="text-xs text-blue-700">
                  {selectedPatient.patient_id} Â· MRN: {selectedPatient.medical_record_number}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="success">Selected</Badge>
                <Button type="button" variant="ghost" size="sm"
                  onClick={() => { setSelectedPatient(null); setValue("patient_uuid", ""); }}>
                  Change
                </Button>
              </div>
            </div>
          )}

          {/* Demo quick-select */}
          {!selectedPatient && (
            <div className="mt-3">
              <p className="text-xs text-gray-500 mb-2">Or pick a demo patient:</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { name: "Arjun Kumar",  id: "00000000-0000-0000-0000-000000000200" },
                  { name: "Priya Sharma", id: "00000000-0000-0000-0000-000000000201" },
                  { name: "Ravi Nair",    id: "00000000-0000-0000-0000-000000000202" },
                ].map((p) => (
                  <button key={p.id} type="button"
                    onClick={() => patientService.get(p.id).then(r => { setSelectedPatient(r); setValue("patient_uuid", r.id); }).catch(() => {})}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs hover:border-blue-400 hover:bg-blue-50 transition-colors">
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {errors.patient_uuid && (
            <p className="text-xs text-red-600 mt-2">{errors.patient_uuid.message}</p>
          )}
          {/* Hidden field */}
          <input type="hidden" {...register("patient_uuid")} />
        </Card>

        {/* Prescription form */}
        <Card>
          <h2 className="text-lg font-semibold mb-5">Prescription Details</h2>
          {error && <Alert level="error" className="mb-4">{error}</Alert>}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Start Date *" type="date" error={errors.start_date?.message} {...register("start_date")} />
              <Input label="End Date" type="date" {...register("end_date")} />
              <div className="sm:col-span-2">
                <label className="text-sm font-medium text-slate-700">Diagnosis</label>
                <textarea rows={2}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. Upper respiratory tract infection"
                  {...register("diagnosis")} />
              </div>
            </div>

            {/* Medication items */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-700">
                  Medication Items ({fields.length})
                </h3>
                <Button type="button" variant="outline" size="sm"
                  onClick={() => append({ medication_name: "", generic_name: "", dosage: "", strength: "", route: "oral", frequency: "" })}>
                  <Plus className="h-3.5 w-3.5" /> Add Item
                </Button>
              </div>

              {fields.map((field, i) => (
                <div key={field.id} className="rounded-xl border border-gray-200 bg-gray-50 p-4 mb-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      Medication {i + 1}
                    </span>
                    {fields.length > 1 && (
                      <button type="button" onClick={() => remove(i)}
                        className="text-red-400 hover:text-red-600 p-1 rounded">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input label="Medication Name *"
                      error={errors.items?.[i]?.medication_name?.message}
                      placeholder="e.g. Amoxicillin"
                      {...register(`items.${i}.medication_name`)} />
                    <Input label="Generic Name"
                      placeholder="e.g. Amoxicillin"
                      {...register(`items.${i}.generic_name`)} />
                    <Input label="Dosage *"
                      error={errors.items?.[i]?.dosage?.message}
                      placeholder="e.g. 1 capsule"
                      {...register(`items.${i}.dosage`)} />
                    <Input label="Strength *"
                      error={errors.items?.[i]?.strength?.message}
                      placeholder="e.g. 500mg"
                      {...register(`items.${i}.strength`)} />
                    <Select label="Route *" options={routeOptions}
                      {...register(`items.${i}.route`)} />
                    <Input label="Frequency *"
                      error={errors.items?.[i]?.frequency?.message}
                      placeholder="e.g. Twice daily"
                      {...register(`items.${i}.frequency`)} />
                    <Input label="Duration (days)" type="number"
                      placeholder="e.g. 7"
                      {...register(`items.${i}.duration_days`)} />
                    <Input label="Quantity" type="number"
                      placeholder="e.g. 14"
                      {...register(`items.${i}.quantity`)} />
                    <div className="sm:col-span-2">
                      <Input label="Special Instructions"
                        placeholder="e.g. Take with food"
                        {...register(`items.${i}.special_instructions`)} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
              <Button type="submit" loading={isSubmitting} disabled={!selectedPatient}>
                Create Prescription
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}

