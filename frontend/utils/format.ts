import { format, parseISO } from "date-fns";

export function formatDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

export function formatDateTime(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "dd MMM yyyy, HH:mm");
  } catch {
    return dateStr;
  }
}

export function prescriptionStatusLabel(status: string): string {
  const map: Record<string, string> = {
    active: "Active",
    pending_approval: "Pending Approval",
    completed: "Completed",
    discontinued: "Discontinued",
    cancelled: "Cancelled",
    expired: "Expired",
  };
  return map[status] ?? status;
}

export function roleLabel(role: string): string {
  const map: Record<string, string> = {
    super_admin: "Super Admin",
    hospital_admin: "Hospital Admin",
    doctor: "Doctor",
    nurse: "Nurse",
    pharmacist: "Pharmacist",
  };
  return map[role] ?? role;
}
