"use client";
import { Suspense } from "react";
import VerificationPageInner from "./VerificationPageInner";
export default function ThreeWayVerificationPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="animate-spin h-8 w-8 rounded-full border-4 border-blue-600 border-t-transparent" /></div>}>
      <VerificationPageInner />
    </Suspense>
  );
}
