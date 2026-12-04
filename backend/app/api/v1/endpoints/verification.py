"""Three-way verification endpoint."""

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User
from app.models.verification import VerificationSession, VerificationResult, VerificationStatus
from app.security.dependencies import get_current_user, require_clinical_staff
from app.verification.engine import run_three_way_verification
from app.audit.logger import audit
from app.schemas.verification import VerificationResponse

router = APIRouter()


@router.post("/three-way", response_model=VerificationResponse)
async def three_way_verification(
    patient_id: str = Form(...),
    second_identifier: str = Form(...),
    prescription_id: str = Form(...),
    scanned_barcode: str = Form(""),   # optional — empty string skips barcode check
    image: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_clinical_staff),
):
    """
    Execute the three-way verification pipeline:
    1. Patient identity (biometric + second identifier)
    2. Prescription validation
    3. Medication barcode validation + allergy/expiry/duplicate checks

    Returns a structured verification result.
    The frontend MUST NOT determine the final status independently.
    """
    image_bytes = None
    if image:
        image_bytes = await image.read()

    result = await run_three_way_verification(
        db,
        image_bytes=image_bytes,
        patient_id=patient_id,
        second_identifier=second_identifier,
        prescription_id=prescription_id,
        scanned_barcode=scanned_barcode,
        nurse_id=str(current_user.id),
    )

    # Persist verification session
    session = VerificationSession(
        id=uuid.UUID(result.verification_id),
        nurse_id=current_user.id,
        patient_id=uuid.UUID(patient_id) if result.patient_verified else None,
        prescription_id=uuid.UUID(prescription_id),
        overall_status=VerificationStatus(result.overall_status),
        patient_verified=result.patient_verified,
        prescription_verified=result.prescription_verified,
        medication_verified=result.medication_verified,
        allergy_alert=result.allergy_alert,
        expiry_alert=result.expiry_alert,
        duplicate_alert=result.duplicate_alert,
        face_similarity_score=result.face_similarity_score,
        second_identifier_used=second_identifier[:50],
        warnings=str(result.warnings),
        failure_reason=result.failure_reason,
        completed_at=datetime.now(timezone.utc),
    )
    db.add(session)

    await audit(
        db,
        action="verification.three_way",
        outcome="success" if result.overall_status == "VERIFIED" else "failure",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        patient_id=patient_id,
        prescription_id=prescription_id,
        verification_id=result.verification_id,
        failure_reason=result.failure_reason,
        details={
            "overall_status": result.overall_status,
            "patient_verified": result.patient_verified,
            "prescription_verified": result.prescription_verified,
            "medication_verified": result.medication_verified,
            "allergy_alert": result.allergy_alert,
            "expiry_alert": result.expiry_alert,
            "duplicate_alert": result.duplicate_alert,
        },
    )
    await db.commit()

    return VerificationResponse(**result.to_dict())


@router.get("/{verification_id}")
async def get_verification(
    verification_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(VerificationSession).where(VerificationSession.id == verification_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Verification session not found.")
    return {
        "id": str(session.id),
        "overall_status": session.overall_status.value,
        "patient_verified": session.patient_verified,
        "prescription_verified": session.prescription_verified,
        "medication_verified": session.medication_verified,
        "allergy_alert": session.allergy_alert,
        "expiry_alert": session.expiry_alert,
        "duplicate_alert": session.duplicate_alert,
        "failure_reason": session.failure_reason,
        "completed_at": str(session.completed_at),
    }
