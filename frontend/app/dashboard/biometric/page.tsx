"use client";

import { Suspense } from "react";
import BiometricPageInner from "./BiometricPageInner";

export default function BiometricPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="animate-spin h-8 w-8 rounded-full border-4 border-blue-600 border-t-transparent" /></div>}>
      <BiometricPageInner />
    </Suspense>
  );
}
