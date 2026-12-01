import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "BioRx-Verify | Biometric Prescription Verification",
  description:
    "AI-powered biometric medication verification platform for hospitals and clinics.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
            <div className="demo-banner">
              ⚠️ DEMO MODE — Simulated biometric data. Not for clinical use.
            </div>
          )}
          {children}
          <Toaster position="top-right" richColors />
        </AuthProvider>
      </body>
    </html>
  );
}
