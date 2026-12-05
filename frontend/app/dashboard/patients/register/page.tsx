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
import { patientService } from "@/services/dataService";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const schema = z.object({
  full_name: z.string().min(2, "Full name is required"),
  date_of_birth: z.string().min(1, "Date of birth is required"),
  gender: z.string().optional(),
  blood_group: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  emergency_contact_name: z.string().optional(),
  emergency_contact_phone: z.string().optional(),
  existing_conditions: z.string().optional(),
  medical_record_number: z.string().min(1, "Medical record number is required"),
  hospital_registration_number: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function RegisterPatientPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setError(null);
    try {
      const res = await patientService.create({
        ...data,
        hospital_id: user?.hospital_id ?? "00000000-0000-0000-0000-000000000001",
      });
      toast.success(`Patient registered: ${res.patient_id}`);
      router.push(`/dashboard/patients/${res.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? err?.message ?? "Registration failed.");
    }
  };

  const genderOptions = [
    { value: "male", label: "Male" },
    { value: "female", label: "Female" },
    { value: "other", label: "Other" },
    { value: "prefer_not_to_say", label: "Prefer not to say" },
  ];

  const bloodGroupOptions = [
    "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-",
  ].map((bg) => ({ value: bg, label: bg }));

  return (
    <DashboardShell title="Register Patient">
      <div className="max-w-3xl mx-auto">
        <Card>
          <h2 className="text-lg font-semibold text-slate-900 mb-1">New Patient Registration</h2>
          <p className="text-sm text-gray-500 mb-6">
            Fill in all required fields. Patient ID is auto-generated.
          </p>

          {error && (
            <Alert level="error" className="mb-4">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Personal Information */}
            <fieldset>
              <legend className="text-sm font-semibold text-slate-700 mb-3 pb-1 border-b border-gray-100 w-full">
                Personal Information
              </legend>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Input
                    label="Full Name *"
                    placeholder="Enter full name"
                    error={errors.full_name?.message}
                    {...register("full_name")}
                  />
                </div>
                <Input
                  label="Date of Birth *"
                  type="date"
                  error={errors.date_of_birth?.message}
                  {...register("date_of_birth")}
                />
                <Select
                  label="Gender"
                  placeholder="Select gender"
                  options={genderOptions}
                  {...register("gender")}
                />
                <Select
                  label="Blood Group"
                  placeholder="Select blood group"
                  options={bloodGroupOptions}
                  {...register("blood_group")}
                />
                <Input
                  label="Phone Number"
                  type="tel"
                  placeholder="+91-9999999999"
                  {...register("phone")}
                />
                <div className="sm:col-span-2">
                  <label className="text-sm font-medium text-slate-700">Address</label>
                  <textarea
                    rows={2}
                    placeholder="Full address"
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    {...register("address")}
                  />
                </div>
              </div>
            </fieldset>

            {/* Hospital IDs */}
            <fieldset>
              <legend className="text-sm font-semibold text-slate-700 mb-3 pb-1 border-b border-gray-100 w-full">
                Hospital Identifiers
              </legend>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Medical Record Number *"
                  placeholder="MRN-2026-0001"
                  error={errors.medical_record_number?.message}
                  {...register("medical_record_number")}
                />
                <Input
                  label="Hospital Registration Number"
                  placeholder="HRN-2026-0001"
                  {...register("hospital_registration_number")}
                />
              </div>
            </fieldset>

            {/* Emergency Contact */}
            <fieldset>
              <legend className="text-sm font-semibold text-slate-700 mb-3 pb-1 border-b border-gray-100 w-full">
                Emergency Contact
              </legend>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Contact Name"
                  placeholder="Emergency contact name"
                  {...register("emergency_contact_name")}
                />
                <Input
                  label="Contact Phone"
                  type="tel"
                  placeholder="+91-9999999999"
                  {...register("emergency_contact_phone")}
                />
              </div>
            </fieldset>

            {/* Medical History */}
            <fieldset>
              <legend className="text-sm font-semibold text-slate-700 mb-3 pb-1 border-b border-gray-100 w-full">
                Medical History
              </legend>
              <div>
                <label className="text-sm font-medium text-slate-700">
                  Existing Conditions
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Type 2 Diabetes, Hypertension"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  {...register("existing_conditions")}
                />
              </div>
            </fieldset>

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
              <Button type="submit" loading={isSubmitting}>
                Register Patient
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}
