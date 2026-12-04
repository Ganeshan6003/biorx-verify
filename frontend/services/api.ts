/**
 * Central API service layer.
 * All backend communication goes through here.
 */

import axios, { AxiosInstance, AxiosError } from "axios";
import Cookies from "js-cookie";
import type {
  TokenResponse,
  User,
  Patient,
  PatientAllergy,
  Prescription,
  Medication,
  MedicationBatch,
  VerificationResult,
  AdministrationRecord,
  AuditLog,
  SafetyAlert,
  DashboardStats,
} from "@/types";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

// ─── Axios instance ───────────────────────────────────────────────────────────

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000,
  headers: { "Content-Type": "application/json" },
  withCredentials: false,
});

// Attach access token from cookie on every request
api.interceptors.request.use((config) => {
  const token = Cookies.get("access_token");
  if (token) {
    config.headers["Authorization"] = `Bearer ${token}`;
  }
  return config;
});

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const originalRequest = error.config as any;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const rt = Cookies.get("refresh_token");
        if (!rt) throw new Error("No refresh token");
        const { data } = await axios.post<TokenResponse>(
          `${BASE_URL}/auth/refresh`,
          { refresh_token: rt }
        );
        // Store with 8 hour expiry to match backend
        Cookies.set("access_token", data.access_token, { expires: 1 / 3 }); // 8 hours
        Cookies.set("refresh_token", data.refresh_token, { expires: 7 });
        originalRequest.headers["Authorization"] = `Bearer ${data.access_token}`;
        return api(originalRequest);
      } catch {
        Cookies.remove("access_token");
        Cookies.remove("refresh_token");
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  login: (email_or_id: string, password: string, remember_me = false) =>
    api.post<TokenResponse>("/auth/login", { email_or_id, password, remember_me }),

  logout: (refresh_token: string) =>
    api.post("/auth/logout", { refresh_token }),

  me: () => api.get<User>("/auth/me"),
};

// ─── Patients ─────────────────────────────────────────────────────────────────

export const patientApi = {
  list: (params?: { search?: string; skip?: number; limit?: number }) =>
    api.get<Patient[]>("/patients", { params }),

  get: (id: string) => api.get<Patient>(`/patients/${id}`),

  create: (data: Partial<Patient> & { hospital_id: string }) =>
    api.post<Patient>("/patients", data),

  update: (id: string, data: Partial<Patient>) =>
    api.put<Patient>(`/patients/${id}`, data),

  getAllergies: (id: string) =>
    api.get<PatientAllergy[]>(`/patients/${id}/allergies`),

  addAllergy: (id: string, data: Partial<PatientAllergy>) =>
    api.post<PatientAllergy>(`/patients/${id}/allergies`, data),

  getQrCode: (id: string) =>
    api.get<{ qr_base64: string; scan_url: string; patient_name: string; patient_id: string }>(
      `/patients/${id}/qr-code?format=base64`
    ),

  getFullDetails: (id: string) =>
    api.get(`/patients/${id}/full-details`),
};

// ─── Biometrics ───────────────────────────────────────────────────────────────

export const biometricApi = {
  enroll: (patientId: string, imageBlob: Blob, consentConfirmed: boolean) => {
    const form = new FormData();
    form.append("patient_id", patientId);
    form.append("consent_confirmed", String(consentConfirmed));
    form.append("image", imageBlob, "capture.jpg");
    return api.post("/biometrics/enroll", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  verify: (patientId: string, imageBlob: Blob) => {
    const form = new FormData();
    form.append("patient_id", patientId);
    form.append("image", imageBlob, "capture.jpg");
    return api.post("/biometrics/verify", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  revoke: (patientId: string) =>
    api.delete(`/biometrics/${patientId}`),

  searchByFace: (imageBlob: Blob, topK = 3) => {
    const form = new FormData();
    form.append("image", imageBlob, "capture.jpg");
    form.append("top_k", String(topK));
    return api.post("/biometrics/search-by-face", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};

// ─── Prescriptions ────────────────────────────────────────────────────────────

export const prescriptionApi = {
  list: (params?: { patient_id?: string; status?: string }) =>
    api.get<Prescription[]>("/prescriptions", { params }),

  get: (id: string) => api.get<Prescription>(`/prescriptions/${id}`),

  create: (data: any) => api.post<Prescription>("/prescriptions", data),

  discontinue: (id: string, reason: string) =>
    api.post(`/prescriptions/${id}/discontinue`, { reason }),
};

// ─── Medications ──────────────────────────────────────────────────────────────

export const medicationApi = {
  list: (params?: { search?: string }) =>
    api.get<Medication[]>("/medications", { params }),

  get: (id: string) => api.get<Medication>(`/medications/${id}`),

  create: (data: any) => api.post<Medication>("/medications", data),

  addBatch: (data: any) => api.post<MedicationBatch>("/medications/batches", data),

  scan: (barcode: string, session_id?: string) =>
    api.post("/medications/scan", { barcode, session_id }),

  expiring: (days = 30) =>
    api.get<MedicationBatch[]>("/medications/expiring", { params: { days } }),
};

// ─── Verification ─────────────────────────────────────────────────────────────

export const verificationApi = {
  threeWay: (
    patientId: string,
    secondIdentifier: string,
    prescriptionId: string,
    scannedBarcode: string,
    imageBlob?: Blob
  ) => {
    const form = new FormData();
    form.append("patient_id", patientId);
    form.append("second_identifier", secondIdentifier);
    form.append("prescription_id", prescriptionId);
    form.append("scanned_barcode", scannedBarcode);
    if (imageBlob) form.append("image", imageBlob, "capture.jpg");
    return api.post<VerificationResult>("/verification/three-way", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  get: (id: string) => api.get(`/verification/${id}`),
};

// ─── Administration ───────────────────────────────────────────────────────────

export const administrationApi = {
  confirm: (data: {
    verification_session_id: string;
    patient_id: string;
    prescription_id: string;
    prescription_item_id?: string;
    medication_id: string;
    batch_id?: string;
    dosage_given: string;
    route_given: string;
    nurse_confirmation_text: string;
    idempotency_key: string;
    notes?: string;
  }) => api.post("/administrations/confirm", data),

  notAdministered: (data: {
    verification_session_id?: string;
    patient_id: string;
    prescription_id: string;
    medication_id: string;
    reason: string;
    notes?: string;
    idempotency_key: string;
  }) => api.post("/administrations/not-administered", data),

  list: (params?: { patient_id?: string }) =>
    api.get<AdministrationRecord[]>("/administrations", { params }),
};

// ─── Alerts ───────────────────────────────────────────────────────────────────

export const alertApi = {
  list: (params?: { acknowledged?: boolean }) =>
    api.get<SafetyAlert[]>("/alerts", { params }),

  acknowledge: (id: string, note?: string) =>
    api.post(`/alerts/${id}/acknowledge`, null, { params: { note } }),
};

// ─── Audit ────────────────────────────────────────────────────────────────────

export const auditApi = {
  list: (params?: {
    action?: string;
    patient_id?: string;
    outcome?: string;
    skip?: number;
    limit?: number;
  }) => api.get<AuditLog[]>("/audit-logs", { params }),
};

// ─── Dashboard ────────────────────────────────────────────────────────────────

export const dashboardApi = {
  stats: () => api.get<DashboardStats>("/dashboard/statistics"),
  recentActivity: () => api.get("/dashboard/recent-activities"),
};

// ─── Users ────────────────────────────────────────────────────────────────────

export const userApi = {
  list: (params?: { role?: string }) =>
    api.get<User[]>("/users", { params }),

  create: (data: any) => api.post<User>("/users", data),

  update: (id: string, data: any) => api.put<User>(`/users/${id}`, data),
};

export default api;
