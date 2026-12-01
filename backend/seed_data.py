"""
⚠️  DEMO SEED DATA — For development and demonstration only.

Can be called as a script (python seed_data.py) or from the app lifespan.
"""

import asyncio
import uuid
from datetime import date, timedelta
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession


DEMO_HOSPITAL_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")
DEMO_ADMIN_ID    = uuid.UUID("00000000-0000-0000-0000-000000000010")
DEMO_DOCTOR_ID   = uuid.UUID("00000000-0000-0000-0000-000000000011")
DEMO_NURSE_ID    = uuid.UUID("00000000-0000-0000-0000-000000000012")
DEMO_PHARMA_ID   = uuid.UUID("00000000-0000-0000-0000-000000000013")
DEMO_MED1_ID     = uuid.UUID("00000000-0000-0000-0000-000000000100")
DEMO_MED2_ID     = uuid.UUID("00000000-0000-0000-0000-000000000101")
DEMO_MED3_ID     = uuid.UUID("00000000-0000-0000-0000-000000000102")
DEMO_MED4_ID     = uuid.UUID("00000000-0000-0000-0000-000000000103")
DEMO_MED5_ID     = uuid.UUID("00000000-0000-0000-0000-000000000104")
DEMO_PATIENT1_ID = uuid.UUID("00000000-0000-0000-0000-000000000200")
DEMO_PATIENT2_ID = uuid.UUID("00000000-0000-0000-0000-000000000201")
DEMO_PATIENT3_ID = uuid.UUID("00000000-0000-0000-0000-000000000202")
DEMO_PATIENT4_ID = uuid.UUID("00000000-0000-0000-0000-000000000203")
DEMO_PATIENT5_ID = uuid.UUID("00000000-0000-0000-0000-000000000204")
DEMO_RX1_ID      = uuid.UUID("00000000-0000-0000-0000-000000000300")
DEMO_RX2_ID      = uuid.UUID("00000000-0000-0000-0000-000000000301")
DEMO_RX3_ID      = uuid.UUID("00000000-0000-0000-0000-000000000302")


async def seed(db: Optional[AsyncSession] = None):
    """Seed demo data. If db is None, creates its own session."""
    close_session = False
    if db is None:
        from app.core.database import AsyncSessionLocal, create_all_tables
        await create_all_tables()
        db = AsyncSessionLocal()
        close_session = True

    try:
        from app.models.hospital import Hospital, Department
        from app.models.user import User
        from app.models.patient import Patient
        from app.models.allergy import PatientAllergy
        from app.models.prescription import Prescription, PrescriptionItem
        from app.models.medication import Medication, MedicationBatch
        from app.security.passwords import hash_password

        today = date.today()

        # Hospital
        db.add(Hospital(
            id=DEMO_HOSPITAL_ID, name="[DEMO] City General Hospital",
            code="CGH-DEMO", address="123 Demo Street", is_active=True,
        ))

        # Users
        for uid, email, name, role in [
            (DEMO_ADMIN_ID,   "admin@demo.biorx",  "[DEMO] Admin User",         "hospital_admin"),
            (DEMO_DOCTOR_ID,  "doctor@demo.biorx", "[DEMO] Dr. Sarah Johnson",  "doctor"),
            (DEMO_NURSE_ID,   "nurse@demo.biorx",  "[DEMO] Nurse Maria Chen",   "nurse"),
            (DEMO_PHARMA_ID,  "pharma@demo.biorx", "[DEMO] Pharmacist Raj Patel","pharmacist"),
        ]:
            db.add(User(
                id=uid, email=email,
                hashed_password=hash_password("Demo@" + role.split("_")[-1].capitalize() + "123"),
                full_name=name, role=role,
                employee_id=f"EMP-{role[:3].upper()}-001",
                hospital_id=DEMO_HOSPITAL_ID,
                is_active=True, is_verified=True,
            ))

        # Medications
        meds = [
            (DEMO_MED1_ID, "MED-AMOX-500", "Amoxicillin",   "Amoxil",     "capsule", "500mg", "BARCODE-AMOX-500"),
            (DEMO_MED2_ID, "MED-METF-500", "Metformin",     "Glucophage", "tablet",  "500mg", "BARCODE-METF-500"),
            (DEMO_MED3_ID, "MED-LISI-10",  "Lisinopril",    "Zestril",    "tablet",  "10mg",  "BARCODE-LISI-10"),
            (DEMO_MED4_ID, "MED-PENI-500", "Penicillin V",  "Pen-VK",     "tablet",  "500mg", "BARCODE-PENI-500"),
            (DEMO_MED5_ID, "MED-PARA-650", "Paracetamol",   "Calpol",     "tablet",  "650mg", "BARCODE-PARA-650"),
        ]
        for mid, code, generic, brand, form, strength, barcode in meds:
            db.add(Medication(
                id=mid, hospital_id=DEMO_HOSPITAL_ID,
                medicine_code=code, generic_name=generic, brand_name=brand,
                dosage_form=form, strength=strength, barcode=barcode,
                stock_quantity=200, reorder_level=20,
                is_active=True, is_recalled=False,
            ))

        # Batches
        db.add(MedicationBatch(id=uuid.uuid4(), medication_id=DEMO_MED1_ID,
            batch_number="BATCH-AMOX-2026-01", barcode="BATCH-BARCODE-AMOX-01",
            manufacturing_date=today - timedelta(days=180), expiry_date=today + timedelta(days=365),
            quantity=200, is_quarantined=False, is_recalled=False))
        db.add(MedicationBatch(id=uuid.uuid4(), medication_id=DEMO_MED2_ID,
            batch_number="BATCH-METF-2026-01", barcode="BATCH-BARCODE-METF-01",
            manufacturing_date=today - timedelta(days=90), expiry_date=today + timedelta(days=730),
            quantity=300, is_quarantined=False, is_recalled=False))
        db.add(MedicationBatch(id=uuid.uuid4(), medication_id=DEMO_MED3_ID,
            batch_number="BATCH-LISI-EXPIRED", barcode="BATCH-BARCODE-LISI-EXPIRED",
            manufacturing_date=today - timedelta(days=730), expiry_date=today - timedelta(days=30),
            quantity=0, is_quarantined=False, is_recalled=False))
        db.add(MedicationBatch(id=uuid.uuid4(), medication_id=DEMO_MED5_ID,
            batch_number="BATCH-PARA-2026-01", barcode="BATCH-BARCODE-PARA-01",
            manufacturing_date=today - timedelta(days=30), expiry_date=today + timedelta(days=365),
            quantity=500, is_quarantined=False, is_recalled=False))

        # Patients
        patients_data = [
            (DEMO_PATIENT1_ID, "PAT-DEMO-0001", "MRN-DEMO-0001", "[DEMO] Arjun Kumar",   date(1985, 3, 15),  "male",   "A+"),
            (DEMO_PATIENT2_ID, "PAT-DEMO-0002", "MRN-DEMO-0002", "[DEMO] Priya Sharma",  date(1992, 7, 22),  "female", "O+"),
            (DEMO_PATIENT3_ID, "PAT-DEMO-0003", "MRN-DEMO-0003", "[DEMO] Ravi Nair",     date(1970, 11, 8),  "male",   "B+"),
            (DEMO_PATIENT4_ID, "PAT-DEMO-0004", "MRN-DEMO-0004", "[DEMO] Meena Gupta",   date(1988, 5, 30),  "female", "AB+"),
            (DEMO_PATIENT5_ID, "PAT-DEMO-0005", "MRN-DEMO-0005", "[DEMO] Suresh Pillai", date(1955, 1, 20),  "male",   "O-"),
        ]
        for pid, pat_id, mrn, name, dob, gender, bg in patients_data:
            db.add(Patient(
                id=pid, patient_id=pat_id, hospital_id=DEMO_HOSPITAL_ID,
                medical_record_number=mrn, hospital_registration_number=mrn.replace("MRN", "HRN"),
                full_name=name, date_of_birth=dob, gender=gender, blood_group=bg,
                is_active=True, biometric_enrolled=False,
            ))

        # Allergies
        db.add(PatientAllergy(id=uuid.uuid4(), patient_id=DEMO_PATIENT2_ID,
            allergen="Penicillin", allergen_type="drug",
            reaction="Anaphylaxis", severity="life_threatening",
            notes="[DEMO] Severe penicillin allergy"))
        db.add(PatientAllergy(id=uuid.uuid4(), patient_id=DEMO_PATIENT4_ID,
            allergen="Sulfa", allergen_type="drug", reaction="Skin rash", severity="moderate"))
        db.add(PatientAllergy(id=uuid.uuid4(), patient_id=DEMO_PATIENT5_ID,
            allergen="Aspirin", allergen_type="drug", reaction="Gastric bleeding", severity="severe"))

        # Prescriptions
        db.add(Prescription(id=DEMO_RX1_ID, prescription_number="RX-DEMO-0001",
            patient_id=DEMO_PATIENT1_ID, doctor_id=DEMO_DOCTOR_ID, hospital_id=DEMO_HOSPITAL_ID,
            status="active", diagnosis="[DEMO] Upper respiratory tract infection",
            start_date=today, end_date=today + timedelta(days=7), is_active=True))
        db.add(Prescription(id=DEMO_RX2_ID, prescription_number="RX-DEMO-0002",
            patient_id=DEMO_PATIENT2_ID, doctor_id=DEMO_DOCTOR_ID, hospital_id=DEMO_HOSPITAL_ID,
            status="active", diagnosis="[DEMO] Type 2 Diabetes management",
            start_date=today, end_date=today + timedelta(days=30), is_active=True))
        db.add(Prescription(id=DEMO_RX3_ID, prescription_number="RX-DEMO-0003",
            patient_id=DEMO_PATIENT3_ID, doctor_id=DEMO_DOCTOR_ID, hospital_id=DEMO_HOSPITAL_ID,
            status="active", diagnosis="[DEMO] Pain management",
            start_date=today, end_date=today + timedelta(days=5), is_active=True))

        # Prescription Items
        db.add(PrescriptionItem(id=uuid.uuid4(), prescription_id=DEMO_RX1_ID,
            medication_id=DEMO_MED1_ID, medication_name="Amoxicillin", generic_name="Amoxicillin",
            dosage="1 capsule", strength="500mg", route="oral",
            frequency="Three times daily", administration_times='["08:00","14:00","20:00"]',
            duration_days=7, quantity=21, is_active=True))
        db.add(PrescriptionItem(id=uuid.uuid4(), prescription_id=DEMO_RX2_ID,
            medication_id=DEMO_MED2_ID, medication_name="Metformin", generic_name="Metformin",
            dosage="1 tablet", strength="500mg", route="oral",
            frequency="Twice daily with meals", administration_times='["08:00","20:00"]',
            duration_days=30, quantity=60, is_active=True))
        db.add(PrescriptionItem(id=uuid.uuid4(), prescription_id=DEMO_RX3_ID,
            medication_id=DEMO_MED5_ID, medication_name="Paracetamol", generic_name="Paracetamol",
            dosage="1 tablet", strength="650mg", route="oral",
            frequency="Three times daily", administration_times='["08:00","14:00","20:00"]',
            duration_days=5, quantity=15, is_active=True))

        await db.commit()
        print("\n✅ [DEMO] Seed data committed.")
        print("=" * 55)
        print("DEMO CREDENTIALS")
        print("  Admin:      admin@demo.biorx      / Demo@Admin123")
        print("  Doctor:     doctor@demo.biorx     / Demo@Doctor123")
        print("  Nurse:      nurse@demo.biorx      / Demo@Nurse123")
        print("  Pharmacist: pharma@demo.biorx     / Demo@Pharma123")
        print("=" * 55)

    finally:
        if close_session:
            await db.close()


if __name__ == "__main__":
    import sys, os
    sys.path.insert(0, os.path.dirname(__file__))
    asyncio.run(seed())
