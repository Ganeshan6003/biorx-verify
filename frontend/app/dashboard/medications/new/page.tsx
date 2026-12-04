"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import { medicationApi } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const schema = z.object({
  medicine_code: z.string().min(1),
  generic_name: z.string().min(1),
  brand_name: z.string().optional(),
  manufacturer: z.string().optional(),
  dosage_form: z.string().min(1),
  strength: z.string().min(1),
  route_of_administration: z.string().optional(),
  storage_location: z.string().optional(),
  reorder_level: z.coerce.number().min(0),
  stock_quantity: z.coerce.number().min(0),
  barcode: z.string().optional(),
  description: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

const dosageForms = [
  { value: "tablet", label: "Tablet" },
  { value: "capsule", label: "Capsule" },
  { value: "liquid", label: "Liquid" },
  { value: "injection", label: "Injection" },
  { value: "cream", label: "Cream" },
  { value: "inhaler", label: "Inhaler" },
  { value: "drops", label: "Drops" },
  { value: "other", label: "Other" },
];

export default function AddMedicationPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { reorder_level: 10, stock_quantity: 0 },
  });

  const onSubmit = async (data: FormData) => {
    setError(null);
    try {
      const res = await medicationApi.create({
        ...data,
        hospital_id: user?.hospital_id ?? "00000000-0000-0000-0000-000000000001",
      });
      toast.success(`Medication ${res.data.medicine_code} added.`);
      router.push("/dashboard/medications");
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Failed to add medication.");
    }
  };

  return (
    <DashboardShell title="Add Medication">
      <div className="max-w-2xl mx-auto">
        <Card>
          <h2 className="text-lg font-semibold mb-5">New Medication</h2>
          {error && <Alert level="error" className="mb-4">{error}</Alert>}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Medicine Code *" placeholder="MED-AMOX-500" error={errors.medicine_code?.message} {...register("medicine_code")} />
              <Input label="Generic Name *" error={errors.generic_name?.message} {...register("generic_name")} />
              <Input label="Brand Name" {...register("brand_name")} />
              <Input label="Manufacturer" {...register("manufacturer")} />
              <Select label="Dosage Form *" options={dosageForms} placeholder="Select form" error={errors.dosage_form?.message} {...register("dosage_form")} />
              <Input label="Strength *" placeholder="e.g. 500mg" error={errors.strength?.message} {...register("strength")} />
              <Input label="Route of Administration" placeholder="e.g. oral" {...register("route_of_administration")} />
              <Input label="Storage Location" {...register("storage_location")} />
              <Input label="Stock Quantity" type="number" {...register("stock_quantity")} />
              <Input label="Reorder Level" type="number" {...register("reorder_level")} />
              <div className="sm:col-span-2">
                <Input label="Barcode (optional)" placeholder="e.g. BARCODE-AMOX-500" {...register("barcode")} />
              </div>
            </div>
            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
              <Button type="submit" loading={isSubmitting}>Add Medication</Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}
