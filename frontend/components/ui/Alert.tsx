import React from "react";
import { cn } from "@/utils/cn";
import { AlertTriangle, CheckCircle, Info, XCircle } from "lucide-react";

type AlertLevel = "success" | "warning" | "error" | "info";

const styles: Record<AlertLevel, { container: string; icon: React.ReactNode }> = {
  success: {
    container: "bg-green-50 border border-green-200 text-green-800",
    icon: <CheckCircle className="h-5 w-5 text-green-600 shrink-0" />,
  },
  warning: {
    container: "bg-yellow-50 border border-yellow-200 text-yellow-800",
    icon: <AlertTriangle className="h-5 w-5 text-yellow-600 shrink-0" />,
  },
  error: {
    container: "bg-red-50 border border-red-200 text-red-800",
    icon: <XCircle className="h-5 w-5 text-red-600 shrink-0" />,
  },
  info: {
    container: "bg-blue-50 border border-blue-200 text-blue-800",
    icon: <Info className="h-5 w-5 text-blue-600 shrink-0" />,
  },
};

export function Alert({
  level = "info",
  title,
  children,
  className,
}: {
  level?: AlertLevel;
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { container, icon } = styles[level];
  return (
    <div
      className={cn("flex gap-3 rounded-lg p-4", container, className)}
      role="alert"
      aria-live="polite"
    >
      {icon}
      <div className="text-sm">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
