// ─── Auth ────────────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  employee_id?: string;
  hospital_id?: string;
  is_active: boolean;
}

export type UserRole =
  | "super_admin"
  | "hospital_admin"
  | "doctor"
  | "nurse"
  | "pharmacist";

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

// ─── Patient ─────────────────────────────────────────────────────────────────
export interface Patient {
  id: string;
  patient_id: string;
  full_name: string;
  date_of_birth: string;
  gender?: string;
  blood_group?: string;
  phone?: string;
  address?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  existing_conditions?: string;
  medical_record_number: string;
  hospital_registration_number?: string;
  is_active: boolean;
  biometric_enrolled: boolean;
  hospital_id: string;
}

export interface PatientAllergy {
  id: string;
  allergen: string;
  allergen_type: string;
  reaction?: string;
  severity: string;
  notes?: string;
}

// ─── Prescription ─────────────────────────────────────────────────────────────
export interface PrescriptionItem {
  id: string;
  medication_name: string;
  generic_name?: string;
  dosage: string;
  strength: string;
  route: string;
  frequency: string;
  administration_times?: string;
  duration_days?: number;
  quantity?: number;
  special_instructions?: string;
  is_active: boolean;
}

export interface Prescription {
  id: string;
  prescription_number: string;
  patient_id: string;
  doctor_id: string;
  hospital_id: string;
  status: PrescriptionStatus;
  diagnosis?: string;
  notes?: string;
  start_date: string;
  end_date?: string;
  is_active: boolean;
  items: PrescriptionItem[];
}

export type PrescriptionStatus =
  | "active"
  | "pending_approval"
  | "completed"
  | "discontinued"
  | "cancelled"
  | "expired";

// ─── Medication ───────────────────────────────────────────────────────────────
export interface Medication {
  id: string;
  medicine_code: string;
  generic_name: string;
  brand_name?: string;
  manufacturer?: string;
  dosage_form: string;
  strength: string;
  route_of_administration?: string;
  stock_quantity: number;
  reorder_level: number;
  barcode?: string;
  is_active: boolean;
  is_recalled: boolean;
}

export interface MedicationBatch {
  id: string;
  medication_id: string;
  batch_number: string;
  barcode?: string;
  expiry_date: string;
  quantity: number;
  is_quarantined: boolean;
  is_recalled: boolean;
}

// ─── Verification ─────────────────────────────────────────────────────────────
export type VerificationStatus =
  | "VERIFIED"
  | "IDENTITY_REVIEW_REQUIRED"
  | "PRESCRIPTION_MISMATCH"
  | "MEDICATION_MISMATCH"
  | "ALLERGY_ALERT"
  | "EXPIRED_MEDICATION"
  | "DUPLICATE_ADMINISTRATION"
  | "INVALID_PRESCRIPTION"
  | "LIVENESS_FAILURE"
  | "SYSTEM_ERROR";

export interface VerificationResult {
  verification_id: string;
  patient_verified: boolean;
  prescription_verified: boolean;
  medication_verified: boolean;
  allergy_alert: boolean;
  expiry_alert: boolean;
  duplicate_alert: boolean;
  overall_status: VerificationStatus;
  warnings: string[];
  failure_reason?: string;
  requires_human_confirmation: boolean;
  face_similarity_score?: number;
  matched_patient_id?: string;
  matched_patient_name?: string;
  prescription_details?: Record<string, unknown>;
  medication_details?: Record<string, unknown>;
  allergy_details?: Array<Record<string, unknown>>;
}

// ─── Administration ───────────────────────────────────────────────────────────
export interface AdministrationRecord {
  id: string;
  patient_id: string;
  medication_id: string;
  prescription_id: string;
  nurse_id: string;
  status: "administered" | "not_administered" | "partial";
  dosage_given: string;
  route_given: string;
  administered_at: string;
  not_administered_reason?: string;
}

// ─── Audit ────────────────────────────────────────────────────────────────────
export interface AuditLog {
  id: string;
  action: string;
  outcome: string;
  user_id?: string;
  user_role?: string;
  patient_id?: string;
  prescription_id?: string;
  medication_id?: string;
  verification_id?: string;
  administration_id?: string;
  failure_reason?: string;
  ip_address?: string;
  created_at: string;
}

// ─── Alert ────────────────────────────────────────────────────────────────────
export interface SafetyAlert {
  id: string;
  alert_level: "green" | "yellow" | "red";
  alert_type: string;
  message: string;
  acknowledged: boolean;
  acknowledged_by?: string;
  created_at: string;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export interface DashboardStats {
  total_patients: number;
  total_doctors: number;
  total_nurses: number;
  total_pharmacists: number;
  active_prescriptions: number;
  total_medications: number;
  successful_administrations: number;
  successful_verifications: number;
  failed_verifications: number;
  unacknowledged_alerts: number;
}
