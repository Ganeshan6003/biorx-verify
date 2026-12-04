"""Verification schemas."""

from typing import Optional, List
from pydantic import BaseModel


class ThreeWayVerificationRequest(BaseModel):
    patient_id: str
    second_identifier: str  # MRN or date_of_birth string
    prescription_id: str
    scanned_barcode: str
    # image_bytes is passed as a file upload, not in JSON


class VerificationResponse(BaseModel):
    verification_id: str
    patient_verified: bool
    prescription_verified: bool
    medication_verified: bool
    allergy_alert: bool
    expiry_alert: bool
    duplicate_alert: bool
    overall_status: str
    warnings: List[str]
    failure_reason: Optional[str]
    requires_human_confirmation: bool
    face_similarity_score: Optional[float]
    matched_patient_id: Optional[str]
    matched_patient_name: Optional[str]
    prescription_details: Optional[dict]
    medication_details: Optional[dict]
    allergy_details: List[dict] = []


class AdministrationConfirmRequest(BaseModel):
    verification_session_id: str
    patient_id: str
    prescription_id: str
    prescription_item_id: Optional[str] = None
    medication_id: Optional[str] = None
    batch_id: Optional[str] = None
    dosage_given: str
    route_given: str
    nurse_confirmation_text: str
    idempotency_key: str
    notes: Optional[str] = None


class NotAdministeredRequest(BaseModel):
    verification_session_id: Optional[str] = None
    patient_id: str
    prescription_id: str
    medication_id: str
    reason: str
    notes: Optional[str] = None
    idempotency_key: str
