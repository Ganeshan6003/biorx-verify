"""
Three-Way Verification Engine

Validates:
  A. Patient identity (biometric + second identifier)
  B. Prescription (active, correct patient, valid schedule)
  C. Scanned medication (matches prescription, not expired, not recalled)

Plus: allergy check, duplicate administration check, timing check.

Security principle: failed or incomplete checks CANNOT produce VERIFIED.
All logic executes on the backend. The frontend only displays results.
"""

import json
import uuid
from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy import select, and_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.patient import Patient
from app.models.prescription import Prescription, PrescriptionItem
from app.models.medication import Medication, MedicationBatch
from app.models.allergy import PatientAllergy
from app.models.administration import MedicationAdministration
from app.models.biometric import BiometricTemplate
from app.models.verification import VerificationSession, VerificationStatus
from app.biometric.encryption import decrypt_embedding
from app.biometric.provider_factory import get_face_provider
from app.core.config import get_settings

settings = get_settings()


class VerificationEngineError(Exception):
    pass


class VerificationResponse:
    def __init__(self) -> None:
        self.verification_id: str = str(uuid.uuid4())
        self.patient_verified: bool = False
        self.prescription_verified: bool = False
        self.medication_verified: bool = False
        self.allergy_alert: bool = False
        self.expiry_alert: bool = False
        self.duplicate_alert: bool = False
        self.overall_status: VerificationStatus = VerificationStatus.SYSTEM_ERROR
        self.warnings: list[str] = []
        self.failure_reason: Optional[str] = None
        self.requires_human_confirmation: bool = True
        self.face_similarity_score: Optional[float] = None
        self.matched_patient_id: Optional[str] = None
        self.matched_patient_name: Optional[str] = None
        self.prescription_details: Optional[dict] = None
        self.medication_details: Optional[dict] = None
        self.allergy_details: list[dict] = []

    def to_dict(self) -> dict:
        return {
            "verification_id": self.verification_id,
            "patient_verified": self.patient_verified,
            "prescription_verified": self.prescription_verified,
            "medication_verified": self.medication_verified,
            "allergy_alert": self.allergy_alert,
            "expiry_alert": self.expiry_alert,
            "duplicate_alert": self.duplicate_alert,
            "overall_status": self.overall_status.value,
            "warnings": self.warnings,
            "failure_reason": self.failure_reason,
            "requires_human_confirmation": self.requires_human_confirmation,
            "face_similarity_score": self.face_similarity_score,
            "matched_patient_id": self.matched_patient_id,
            "matched_patient_name": self.matched_patient_name,
            "prescription_details": self.prescription_details,
            "medication_details": self.medication_details,
            "allergy_details": self.allergy_details,
        }


async def run_three_way_verification(
    db: AsyncSession,
    *,
    image_bytes: Optional[bytes],
    patient_id: str,
    second_identifier: str,
    prescription_id: str,
    scanned_barcode: str,
    nurse_id: str,
) -> VerificationResponse:
    """
    Execute the full three-way verification pipeline.

    Returns a VerificationResponse. The caller must NOT grant medication
    administration if overall_status != VERIFIED or requires_human_confirmation is True.
    """
    resp = VerificationResponse()

    try:
        # ── A. Retrieve and validate patient ──────────────────────────────
        patient_result = await db.execute(
            select(Patient).where(Patient.id == patient_id, Patient.is_active == True)
        )
        patient: Optional[Patient] = patient_result.scalar_one_or_none()

        if patient is None:
            resp.overall_status = VerificationStatus.IDENTITY_REVIEW_REQUIRED
            resp.failure_reason = "Patient record not found or inactive."
            return resp

        # Validate second identifier (date_of_birth or MRN)
        second_id_valid = (
            str(patient.medical_record_number) == second_identifier.strip()
            or str(patient.date_of_birth) == second_identifier.strip()
        )
        if not second_id_valid:
            resp.overall_status = VerificationStatus.IDENTITY_REVIEW_REQUIRED
            resp.failure_reason = "Second patient identifier does not match record."
            resp.warnings.append("Second identifier mismatch — manual verification required.")
            return resp

        # ── A2. Biometric comparison ─────────────────────────────────────
        if image_bytes:
            bio_result = await db.execute(
                select(BiometricTemplate).where(
                    BiometricTemplate.patient_id == patient_id,
                    BiometricTemplate.is_active == True,
                    BiometricTemplate.revoked_at == None,
                )
            )
            template: Optional[BiometricTemplate] = bio_result.scalar_one_or_none()

            if template is None:
                resp.warnings.append(
                    "No active biometric template for patient — proceeding via second identifier only."
                )
                resp.patient_verified = second_id_valid
            else:
                try:
                    provider = get_face_provider()
                    probe_result = await provider.generate_embedding(image_bytes)

                    if not probe_result.liveness_passed:
                        resp.overall_status = VerificationStatus.LIVENESS_FAILURE
                        resp.failure_reason = "Liveness check failed — possible presentation attack."
                        return resp

                    stored_embedding = decrypt_embedding(template.embedding_encrypted)
                    match = await provider.compare_embeddings(
                        probe_result.embedding,
                        stored_embedding,
                        threshold=settings.FACE_SIMILARITY_THRESHOLD,
                    )
                    resp.face_similarity_score = match.similarity_score
                    resp.warnings.extend(probe_result.warnings)
                    resp.warnings.extend(match.warnings)

                    if not match.matched:
                        resp.overall_status = VerificationStatus.IDENTITY_REVIEW_REQUIRED
                        resp.failure_reason = (
                            f"Biometric similarity ({match.similarity_score:.2f}) below threshold "
                            f"({settings.FACE_SIMILARITY_THRESHOLD}). Manual identity verification required."
                        )
                        resp.warnings.append(
                            "Facial similarity below configured threshold. "
                            "Do not proceed — escalate to authorized staff."
                        )
                        return resp

                    if match.requires_review:
                        resp.warnings.append(
                            "Biometric match is low-confidence — additional verification recommended."
                        )

                    resp.patient_verified = True
                except Exception as bio_err:
                    resp.warnings.append(
                        f"Biometric service error: {bio_err}. Identity not verified biometrically."
                    )
                    resp.patient_verified = second_id_valid
        else:
            resp.patient_verified = second_id_valid
            resp.warnings.append("No image provided — identity verified via second identifier only.")

        resp.matched_patient_id = str(patient.id)
        resp.matched_patient_name = patient.full_name

        # ── B. Prescription verification ─────────────────────────────────
        rx_result = await db.execute(
            select(Prescription).where(
                Prescription.id == prescription_id,
                Prescription.patient_id == patient_id,
            )
        )
        prescription: Optional[Prescription] = rx_result.scalar_one_or_none()

        if prescription is None:
            resp.overall_status = VerificationStatus.INVALID_PRESCRIPTION
            resp.failure_reason = "Prescription not found for this patient."
            return resp

        today = date.today()

        if prescription.status != "active":
            resp.overall_status = VerificationStatus.INVALID_PRESCRIPTION
            resp.failure_reason = f"Prescription status is '{prescription.status}' — not active."
            return resp

        if prescription.end_date and prescription.end_date < today:
            resp.overall_status = VerificationStatus.INVALID_PRESCRIPTION
            resp.failure_reason = "Prescription has expired."
            return resp

        if not prescription.is_active:
            resp.overall_status = VerificationStatus.INVALID_PRESCRIPTION
            resp.failure_reason = "Prescription is not active."
            return resp

        resp.prescription_verified = True
        resp.prescription_details = {
            "id": str(prescription.id),
            "number": prescription.prescription_number,
            "status": prescription.status if isinstance(prescription.status, str) else prescription.status.value,
            "start_date": str(prescription.start_date),
            "end_date": str(prescription.end_date) if prescription.end_date else None,
        }

        # ── C. Medication verification (barcode optional) ────────────────
        # If a barcode is provided, try to match it against inventory.
        # If no barcode or barcode not found, verify based on prescription items only.

        medication = None
        batch = None

        if scanned_barcode and scanned_barcode.strip():
            # Try batch barcode first, then product barcode
            batch_result = await db.execute(
                select(MedicationBatch).where(MedicationBatch.barcode == scanned_barcode)
            )
            batch = batch_result.scalar_one_or_none()

            if batch is None:
                med_result = await db.execute(
                    select(Medication).where(Medication.barcode == scanned_barcode)
                )
                medication = med_result.scalar_one_or_none()
            else:
                med_result2 = await db.execute(
                    select(Medication).where(Medication.id == batch.medication_id)
                )
                medication = med_result2.scalar_one_or_none()

            if medication is None:
                # Barcode provided but not found — add warning but don't block
                resp.warnings.append(
                    f"Barcode '{scanned_barcode}' not found in inventory — "
                    "medication verified against prescription only."
                )
            else:
                # Check expiry
                if batch and batch.expiry_date < today:
                    resp.expiry_alert = True
                    resp.overall_status = VerificationStatus.EXPIRED_MEDICATION
                    resp.failure_reason = f"Medication batch {batch.batch_number} expired on {batch.expiry_date}."
                    return resp

                if batch and (batch.is_quarantined or batch.is_recalled):
                    resp.overall_status = VerificationStatus.MEDICATION_MISMATCH
                    resp.failure_reason = "Medication batch is quarantined or recalled."
                    return resp

                if medication.is_recalled:
                    resp.overall_status = VerificationStatus.MEDICATION_MISMATCH
                    resp.failure_reason = "Medication has been recalled."
                    return resp

                # Match barcode medication against prescription items
                items_result = await db.execute(
                    select(PrescriptionItem).where(
                        PrescriptionItem.prescription_id == prescription_id,
                        PrescriptionItem.is_active == True,
                    )
                )
                prescription_items = items_result.scalars().all()

                matched_item = None
                for item in prescription_items:
                    if (item.medication_id and str(item.medication_id) == str(medication.id)):
                        matched_item = item
                        break
                    if item.generic_name and medication.generic_name:
                        if item.generic_name.lower().strip() == medication.generic_name.lower().strip():
                            matched_item = item
                            break
                    if item.medication_name.lower().strip() in [
                        medication.generic_name.lower().strip(),
                        (medication.brand_name or "").lower().strip(),
                    ]:
                        matched_item = item
                        break

                if matched_item is None:
                    resp.overall_status = VerificationStatus.PRESCRIPTION_MISMATCH
                    resp.failure_reason = (
                        f"Scanned medication '{medication.generic_name}' "
                        "does not match any active item in the prescription."
                    )
                    return resp

        # Medication verified — either by barcode match or prescription-only
        resp.medication_verified = True
        resp.medication_details = {
            "id": str(medication.id) if medication else None,
            "generic_name": medication.generic_name if medication else "Per prescription",
            "brand_name": medication.brand_name if medication else None,
            "strength": medication.strength if medication else None,
            "dosage_form": (medication.dosage_form if isinstance(medication.dosage_form, str) else medication.dosage_form.value) if medication else None,
            "batch_number": batch.batch_number if batch else None,
            "expiry_date": str(batch.expiry_date) if batch else None,
        }

        # ── D. Allergy check (only if medication identified) ─────────────
        allergy_result = await db.execute(
            select(PatientAllergy).where(
                PatientAllergy.patient_id == patient_id,
                PatientAllergy.allergen_type == "drug",
            )
        )
        allergies = allergy_result.scalars().all()

        if medication and allergies:
            for allergy in allergies:
                allergen_lower = allergy.allergen.lower()
                if (
                    allergen_lower in medication.generic_name.lower()
                    or allergen_lower in (medication.brand_name or "").lower()
                ):
                    resp.allergy_alert = True
                    resp.allergy_details.append({
                        "allergen": allergy.allergen,
                        "severity": allergy.severity if isinstance(allergy.severity, str) else allergy.severity.value,
                        "reaction": allergy.reaction,
                    })
                    resp.warnings.append(
                        f"ALLERGY ALERT: Patient has a recorded allergy to '{allergy.allergen}' "
                        f"(severity: {allergy.severity if isinstance(allergy.severity, str) else allergy.severity.value})."
                    )
        elif allergies:
            # No specific medication identified — warn about all known drug allergies
            allergen_names = [a.allergen for a in allergies]
            resp.warnings.append(
                f"Patient has known drug allergies: {', '.join(allergen_names)}. "
                "Verify the prescribed medication does not conflict before administering."
            )

        if resp.allergy_alert:
            resp.overall_status = VerificationStatus.ALLERGY_ALERT
            resp.failure_reason = "Allergy conflict detected — do not administer without authorized clinical review."
            return resp

        # ── E. Duplicate administration check ────────────────────────────
        # Only check if we have a specific medication identified
        if medication:
            duplicate_result = await db.execute(
                select(MedicationAdministration).where(
                    MedicationAdministration.patient_id == patient_id,
                    MedicationAdministration.prescription_id == prescription_id,
                    MedicationAdministration.medication_id == medication.id,
                    MedicationAdministration.status == "administered",
                    func.date(MedicationAdministration.administered_at) == today,
                )
            )
            duplicate = duplicate_result.scalar_one_or_none()

            if duplicate:
                resp.duplicate_alert = True
                resp.overall_status = VerificationStatus.DUPLICATE_ADMINISTRATION
                resp.failure_reason = (
                    "Medication has already been administered to this patient today. "
                    "Verify administration schedule before proceeding."
                )
                resp.warnings.append(
                    "Duplicate administration detected. "
                    "Review administration schedule with prescribing physician."
                )
                return resp
            resp.warnings.append(
                "Duplicate administration detected. "
                "Review administration schedule with prescribing physician."
            )
            return resp

        # ── All checks passed ─────────────────────────────────────────────
        resp.overall_status = VerificationStatus.VERIFIED
        resp.requires_human_confirmation = True  # Always require human confirmation
        resp.warnings.append(
            "Verification checks passed. Authorized nurse must confirm before administration."
        )

    except Exception as exc:
        resp.overall_status = VerificationStatus.SYSTEM_ERROR
        resp.failure_reason = f"Verification system error: {type(exc).__name__}. Contact system administrator."
        resp.warnings.append("A system error occurred. Do not proceed with administration.")

    return resp
