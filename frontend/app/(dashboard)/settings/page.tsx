"use client";

import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { Settings, Shield, Bell, Database } from "lucide-react";

export default function SettingsPage() {
  return (
    <DashboardShell title="Settings">
      <div className="max-w-2xl mx-auto space-y-5">
        <Alert level="info">
          System settings are managed via environment variables in production.
          Contact your system administrator to modify production configuration.
        </Alert>

        <Card>
          <div className="flex items-center gap-2 mb-4">
            <Shield className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-slate-900">Security Settings</h3>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-600">JWT Access Token Expiry</span>
              <span className="font-medium">30 minutes</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-600">Refresh Token Expiry</span>
              <span className="font-medium">7 days</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-600">Account Lockout</span>
              <span className="font-medium">After 5 failed attempts (15 min)</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-600">Password Hashing</span>
              <span className="font-medium text-green-700">Argon2 (secure)</span>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-4">
            <Settings className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-slate-900">Biometric Settings</h3>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-600">Similarity Threshold</span>
              <span className="font-medium">0.80 (configurable via env)</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-600">Biometric Provider</span>
              <span className="font-medium text-amber-700">Mock (DEMO_MODE=true)</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-600">Template Encryption</span>
              <span className="font-medium text-green-700">AES-256 (Fernet)</span>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-4">
            <Database className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-slate-900">System Information</h3>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-600">Application</span>
              <span className="font-medium">BioRx-Verify v1.0.0</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-600">Database</span>
              <span className="font-medium">PostgreSQL 16 + pgvector</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-600">Mode</span>
              <span className="font-medium text-amber-700">
                {process.env.NEXT_PUBLIC_DEMO_MODE === "true" ? "⚠️ DEMO MODE" : "Production"}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
