/**
 * Unified data service — uses Firebase Firestore when configured,
 * falls back to the FastAPI backend otherwise.
 *
 * This means ALL patient data, prescriptions, and administration
 * records are stored persistently in Firebase (not in Render's
 * ephemeral SQLite).
 */

import {
  firebasePatientService,
  firebasePrescriptionService,
  firebaseAdminService,
  firebaseAuditService,
  isFirebaseConfigured,
} from "./firebase";
import { patientApi, prescriptionApi, administrationApi, auditApi } from "./api";
import type { Patient, Prescription } from "@/types";

const USE_FIREBASE = () =>
  typeof window !== "undefined" && isFirebaseConfigured();

// ── Patients ──────────────────────────────────────────────────────────────────

export const patientService = {
  async list(params?: { search?: string; hospital_id?: string }): Promise<any[]> {
    if (USE_FIREBASE()) {
      return firebasePatientService.list(params?.hospital_id, params?.search);
    }
    const r = await patientApi.list(params);
    return r.data;
  },

  async get(id: string): Promise<any> {
    if (USE_FIREBASE()) {
      const p = await firebasePatientService.getById(id);
      if (!p) throw new Error("Patient not found");
      return p;
    }
    const r = await patientApi.get(id);
    return r.data;
  },

  async create(data: any): Promise<any> {
    if (USE_FIREBASE()) {
      // Generate patient_id locally
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const patient_id = `PAT-${today}-${suffix}`;
      const id = await firebasePatientService.create({
        ...data,
        patient_id,
        hospital_id: data.hospital_id ?? "default",
      });
      await firebaseAuditService.log("patient.registered", "success", {
        patient_id: id,
      });
      return { id, patient_id, ...data, biometric_enrolled: false, is_active: true };
    }
    const r = await patientApi.create(data);
    return r.data;
  },

  async update(id: string, data: any): Promise<any> {
    if (USE_FIREBASE()) {
      await firebasePatientService.update(id, data);
      return { id, ...data };
    }
    const r = await patientApi.update(id, data);
    return r.data;
  },

  async getAllergies(id: string): Promise<any[]> {
    // Allergies stored as subcollection — for now return from patient doc
    if (USE_FIREBASE()) {
      const p = await firebasePatientService.getById(id);
      return p?.allergies ?? [];
    }
    const r = await patientApi.getAllergies(id);
    return r.data;
  },

  async addAllergy(id: string, allergy: any): Promise<void> {
    if (USE_FIREBASE()) {
      const p = await firebasePatientService.getById(id);
      const allergies = [...(p?.allergies ?? []), { ...allergy, id: crypto.randomUUID() }];
      await firebasePatientService.update(id, { allergies });
      return;
    }
    await patientApi.addAllergy(id, allergy);
  },
};

// ── Prescriptions ─────────────────────────────────────────────────────────────

export const prescriptionService = {
  async list(params?: { patient_id?: string; status?: string }): Promise<any[]> {
    if (USE_FIREBASE()) {
      if (params?.patient_id) {
        return firebasePrescriptionService.listByPatient(params.patient_id);
      }
      return firebasePrescriptionService.listAll();
    }
    const r = await prescriptionApi.list(params);
    return r.data;
  },

  async get(id: string): Promise<any> {
    if (USE_FIREBASE()) {
      const p = await firebasePrescriptionService.getById(id);
      if (!p) throw new Error("Prescription not found");
      return p;
    }
    const r = await prescriptionApi.get(id);
    return r.data;
  },

  async create(data: any): Promise<any> {
    if (USE_FIREBASE()) {
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const seq = Math.floor(Math.random() * 90000) + 10000;
      const prescription_number = `RX-${today}-${seq}`;
      const id = await firebasePrescriptionService.create({
        ...data,
        prescription_number,
      });
      await firebaseAuditService.log("prescription.created", "success", {
        prescription_id: id,
        patient_id: data.patient_id,
      });
      return { id, prescription_number, ...data, status: "active", is_active: true, items: data.items ?? [] };
    }
    const r = await prescriptionApi.create(data);
    return r.data;
  },

  async discontinue(id: string, reason: string, userId = "unknown"): Promise<void> {
    if (USE_FIREBASE()) {
      await firebasePrescriptionService.discontinue(id, reason, userId);
      return;
    }
    await prescriptionApi.discontinue(id, reason);
  },
};

// ── Administration ────────────────────────────────────────────────────────────

export const administrationService = {
  async list(params?: { patient_id?: string }): Promise<any[]> {
    if (USE_FIREBASE()) {
      if (params?.patient_id) {
        return firebaseAdminService.listByPatient(params.patient_id);
      }
      return firebaseAdminService.listAll();
    }
    const r = await administrationApi.list(params);
    return r.data;
  },

  async record(data: any): Promise<any> {
    if (USE_FIREBASE()) {
      const id = await firebaseAdminService.record(data);
      await firebaseAuditService.log("administration.confirmed", "success", {
        administration_id: id,
        patient_id: data.patient_id,
      });
      return { id, message: "Administration recorded successfully." };
    }
    const r = await administrationApi.confirm(data);
    return r.data;
  },
};

// ── Audit ─────────────────────────────────────────────────────────────────────

export const auditService = {
  async list(params?: any): Promise<any[]> {
    if (USE_FIREBASE()) {
      return firebaseAuditService.listAll(params?.limit ?? 100);
    }
    const r = await auditApi.list(params);
    return r.data;
  },
};
