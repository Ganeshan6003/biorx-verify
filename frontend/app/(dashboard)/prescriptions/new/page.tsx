"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import { prescriptionApi } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

const itemSchema = z.object({
  medication_name: z.string().min(1),
  generic_name: z.string().optional(),
  dosage: z.string().min(1),
  strength: z.string().min(1),
  route: z.string().min(1),
  frequency: z.string().min(1),
  duration_days: z.coerce.number().optional(),
  quantity: z.coerce.number().optional(),
  special_instructions: z.string().optional(),
});

const schema = z.object({
  patient_id: z.string().min(1),
  diagnosis: z.string().optional(),
  notes: z.string().optional(),
  start_date: z.string().min(1),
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
  const [error, setError] = useState<string | null>(null);

  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      items: [{ medication_name: "", generic_name: "", dosage: "", strength: "", route: "oral", frequency: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  const onSubmit = async (data: FormData) => {
    setError(null);
    try {
      const res = await prescriptionApi.create({
        ...data,
        hospital_id: user?.hospital_id ?? "00000000-0000-0000-0000-000000000001",
      });
      toast.success(`Prescription ${res.data.prescription_number} created.`);
      router.push(`/dashboard/prescriptions/${res.data.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Failed to create prescription.");
    }
  };

  return (
    <DashboardShell title="Create Prescription">
      <div className="max-w-3xl mx-auto">
        <Card>
          <h2 className="text-lg font-semibold mb-5">New Prescription</h2>
          {error && <Alert level="error" className="mb-4">{error}</Alert>}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  label="Patient ID *"
                  placeholder="PAT-DEMO-0001"
                  error={errors.patient_id?.message}
                  {...register("patient_id")}
                />
              </div>
              <Input label="Start Date *" type="date" error={errors.start_date?.message} {...register("start_date")} />
              <Input label="End Date" type="date" {...register("end_date")} />
              <div className="sm:col-span-2">
                <label className="text-sm font-medium text-slate-700">Diagnosis</label>
                <textarea rows={2} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" {...register("diagnosis")} />
              </div>
            </div>

            {/* Prescription items */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-700">Medication Items</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => append({ medication_name: "", generic_name: "", dosage: "", strength: "", route: "oral", frequency: "" })}
                >
                  <Plus className="h-3.5 w-3.5" />Add Item
                </Button>
              </div>
              {fields.map((field, i) => (
                <div key={field.id} className="rounded-lg border border-gray-200 p-4 mb-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-500">Item {i + 1}</span>
                    {fields.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)}>
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Medication Name *" {...register(`items.${i}.medication_name`)} />
                    <Input label="Generic Name" {...register(`items.${i}.generic_name`)} />
                    <Input label="Dosage *" placeholder="e.g. 1 tablet" {...register(`items.${i}.dosage`)} />
                    <Input label="Strength *" placeholder="e.g. 500mg" {...register(`items.${i}.strength`)} />
                    <Select label="Route *" options={routeOptions} {...register(`items.${i}.route`)} />
                    <Input label="Frequency *" placeholder="e.g. twice daily" {...register(`items.${i}.frequency`)} />
                    <Input label="Duration (days)" type="number" {...register(`items.${i}.duration_days`)} />
                    <Input label="Quantity" type="number" {...register(`items.${i}.quantity`)} />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
              <Button type="submit" loading={isSubmitting}>Create Prescription</Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}
