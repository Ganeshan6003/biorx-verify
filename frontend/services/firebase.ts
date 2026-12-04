/**
 * Firebase configuration and Firestore service for BioRx-Verify.
 *
 * Collections:
 *   patients/          — patient records
 *   prescriptions/     — prescriptions + items subcollection
 *   biometrics/        — encrypted face descriptors (restricted)
 *   administrations/   — medication administration records
 *   audit_logs/        — append-only audit trail
 *   users/             — user profiles (auth handled by backend JWT)
 */

import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
  type Firestore,
  type QueryConstraint,
} from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";

// ── Firebase config — loaded from environment variables ───────────────────────
// Add these to Vercel env vars and your .env.local
const firebaseConfig = {
  apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Singleton — avoid re-initializing on hot reloads
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db: Firestore = getFirestore(app);
export const storage = getStorage(app);

// ── Helpers ───────────────────────────────────────────────────────────────────

function isFirebaseConfigured(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  );
}

function ts() {
  return serverTimestamp();
}

// ── Patient CRUD ──────────────────────────────────────────────────────────────

export const firebasePatientService = {
  async create(data: any): Promise<string> {
    const ref = await addDoc(collection(db, "patients"), {
      ...data,
      biometric_enrolled: false,
      is_active: true,
      created_at: ts(),
      updated_at: ts(),
    });
    // Store the Firestore document ID as the patient's id
    await updateDoc(ref, { id: ref.id });
    return ref.id;
  },

  async getById(id: string): Promise<any | null> {
    const snap = await getDoc(doc(db, "patients", id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async list(hospitalId?: string, searchTerm?: string): Promise<any[]> {
    const constraints: QueryConstraint[] = [orderBy("created_at", "desc"), limit(100)];
    if (hospitalId) constraints.unshift(where("hospital_id", "==", hospitalId));
    const q = query(collection(db, "patients"), ...constraints);
    const snap = await getDocs(q);
    let results = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      results = results.filter((p: any) =>
        p.full_name?.toLowerCase().includes(s) ||
        p.patient_id?.toLowerCase().includes(s) ||
        p.medical_record_number?.toLowerCase().includes(s)
      );
    }
    return results;
  },

  async update(id: string, data: any): Promise<void> {
    await updateDoc(doc(db, "patients", id), { ...data, updated_at: ts() });
  },
};

// ── Prescription CRUD ─────────────────────────────────────────────────────────

export const firebasePrescriptionService = {
  async create(data: any): Promise<string> {
    const ref = await addDoc(collection(db, "prescriptions"), {
      ...data,
      status: "active",
      is_active: true,
      created_at: ts(),
      updated_at: ts(),
    });
    await updateDoc(ref, { id: ref.id });
    return ref.id;
  },

  async getById(id: string): Promise<any | null> {
    const snap = await getDoc(doc(db, "prescriptions", id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async listByPatient(patientId: string): Promise<any[]> {
    const q = query(
      collection(db, "prescriptions"),
      where("patient_id", "==", patientId),
      orderBy("created_at", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async listAll(hospitalId?: string): Promise<any[]> {
    const constraints: QueryConstraint[] = [orderBy("created_at", "desc"), limit(100)];
    if (hospitalId) constraints.unshift(where("hospital_id", "==", hospitalId));
    const snap = await getDocs(query(collection(db, "prescriptions"), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async update(id: string, data: any): Promise<void> {
    await updateDoc(doc(db, "prescriptions", id), { ...data, updated_at: ts() });
  },

  async discontinue(id: string, reason: string, userId: string): Promise<void> {
    await updateDoc(doc(db, "prescriptions", id), {
      status: "discontinued",
      is_active: false,
      discontinued_reason: reason,
      discontinued_by: userId,
      discontinued_at: ts(),
      updated_at: ts(),
    });
  },
};

// ── Biometric templates ───────────────────────────────────────────────────────
// Face descriptors stored as arrays — encrypted on frontend before storage

export const firebaseBiometricService = {
  async enroll(patientId: string, encryptedDescriptor: string, enrolledBy: string): Promise<void> {
    await setDoc(doc(db, "biometrics", patientId), {
      patient_id: patientId,
      encrypted_descriptor: encryptedDescriptor,
      enrolled_by: enrolledBy,
      is_active: true,
      model: "face-api.js-v0.22",
      enrolled_at: ts(),
    });
    // Mark patient as enrolled
    await updateDoc(doc(db, "patients", patientId), {
      biometric_enrolled: true,
      updated_at: ts(),
    });
  },

  async getTemplate(patientId: string): Promise<any | null> {
    const snap = await getDoc(doc(db, "biometrics", patientId));
    return snap.exists() ? snap.data() : null;
  },

  async revoke(patientId: string): Promise<void> {
    await updateDoc(doc(db, "biometrics", patientId), {
      is_active: false,
      revoked_at: ts(),
    });
    await updateDoc(doc(db, "patients", patientId), {
      biometric_enrolled: false,
      updated_at: ts(),
    });
  },
};

// ── Administration records ────────────────────────────────────────────────────

export const firebaseAdminService = {
  async record(data: any): Promise<string> {
    const ref = await addDoc(collection(db, "administrations"), {
      ...data,
      administered_at: ts(),
    });
    return ref.id;
  },

  async listByPatient(patientId: string): Promise<any[]> {
    const q = query(
      collection(db, "administrations"),
      where("patient_id", "==", patientId),
      orderBy("administered_at", "desc"),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async listAll(): Promise<any[]> {
    const q = query(collection(db, "administrations"), orderBy("administered_at", "desc"), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
};

// ── Audit logs ────────────────────────────────────────────────────────────────

export const firebaseAuditService = {
  async log(action: string, outcome: string, details: any): Promise<void> {
    await addDoc(collection(db, "audit_logs"), {
      action,
      outcome,
      ...details,
      created_at: ts(),
    });
  },

  async listAll(limitN = 100): Promise<any[]> {
    const q = query(collection(db, "audit_logs"), orderBy("created_at", "desc"), limit(limitN));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
};

export { isFirebaseConfigured };
