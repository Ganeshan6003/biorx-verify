"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck, Eye, EyeOff, Lock, User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { toast } from "sonner";

const schema = z.object({
  email_or_id: z.string().min(1, "Email or Employee ID is required"),
  password: z.string().min(1, "Password is required"),
  remember_me: z.boolean().optional(),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setAuthError(null);
    try {
      await login(data.email_or_id, data.password);
      toast.success("Login successful");
      router.push("/dashboard");
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ?? "Invalid credentials. Please try again.";
      setAuthError(msg);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-gradient-to-br from-blue-900 via-blue-800 to-blue-700 p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <span className="text-xl font-bold">BioRx-Verify</span>
        </div>
        <div>
          <h2 className="text-4xl font-bold leading-tight mb-4">
            Medication Safety<br />Through Verification
          </h2>
          <p className="text-blue-200 text-lg leading-relaxed">
            Three-way biometric verification ensures the right patient receives
            the right medication at the right time.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-4">
            {[
              { label: "Patient Identity", desc: "Biometric + 2nd ID" },
              { label: "Prescription", desc: "Active & authorized" },
              { label: "Medication", desc: "Scan & verify" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white/10 p-4">
                <div className="text-sm font-semibold">{item.label}</div>
                <div className="text-xs text-blue-200 mt-1">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="text-blue-300 text-xs">
          ⚠️ Demo Mode — Simulated biometric data. Not for clinical use.
        </p>
      </div>

      {/* Right login form */}
      <div className="flex flex-1 items-center justify-center bg-gray-50 px-6 py-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <ShieldCheck className="h-7 w-7 text-blue-600" />
            <span className="text-xl font-bold text-slate-900">BioRx-Verify</span>
          </div>

          <div className="bg-white rounded-2xl shadow-card border border-gray-100 p-8">
            <h1 className="text-2xl font-bold text-slate-900 mb-1">Sign in</h1>
            <p className="text-sm text-gray-500 mb-6">
              Enter your credentials to access your dashboard
            </p>

            {authError && (
              <Alert level="error" className="mb-4">
                {authError}
              </Alert>
            )}

            {/* Demo credentials hint */}
            <div className="mb-5 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
              <strong>Demo credentials:</strong>
              <div className="mt-1 space-y-0.5">
                <div>Admin: admin@demo.biorx / Demo@Admin123</div>
                <div>Doctor: doctor@demo.biorx / Demo@Doctor123</div>
                <div>Nurse: nurse@demo.biorx / Demo@Nurse123</div>
                <div>Pharmacist: pharma@demo.biorx / Demo@Pharma123</div>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input
                label="Email or Employee ID"
                placeholder="admin@demo.biorx or EMP-001"
                leftIcon={<User className="h-4 w-4" />}
                error={errors.email_or_id?.message}
                {...register("email_or_id")}
              />

              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    type={showPass ? "text" : "password"}
                    placeholder="Enter your password"
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-10 pr-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    onClick={() => setShowPass(!showPass)}
                    aria-label={showPass ? "Hide password" : "Show password"}
                  >
                    {showPass ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300 text-blue-600"
                    {...register("remember_me")}
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  className="text-sm text-blue-600 hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={isSubmitting}
              >
                Sign in
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
