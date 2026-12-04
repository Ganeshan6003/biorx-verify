"""Medication administration confirmation endpoints."""

import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.administration import MedicationAdministration
from app.models.verification import VerificationSession
from app.models.prescription import Prescription
from app.models.user import User
from app.schemas.verification import AdministrationConfirmRequest, NotAdministeredRequest
from app.security.dependencies import get_current_user, require_clinical_staff
from app.audit.logger import audit

router = APIRouter()


@router.post("/confirm", status_code=201)
async def confirm_administration(
    body: AdministrationConfirmRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_clinical_staff),
):
    """
    Record confirmed medication administration AFTER verification passes
    and nurse provides explicit acknowledgment.
    Uses idempotency_key to prevent duplicate records.
    """
    # Revalidate verification session
    vs_result = await db.execute(
        select(VerificationSession).where(VerificationSession.id == body.verification_session_id)
    )
    session: VerificationSession | None = vs_result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="Verification session not found.")

    if session.overall_status != "VERIFIED":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot confirm: verification status is '{session.overall_status}', not VERIFIED.",
        )

    # Revalidate prescription is still active
    rx_result = await db.execute(
        select(Prescription).where(
            Prescription.id == body.prescription_id,
            Prescription.is_active == True,
            Prescription.status == "active",
        )
    )
    prescription = rx_result.scalar_one_or_none()
    if not prescription:
        raise HTTPException(status_code=400, detail="Prescription is no longer active.")

    # Idempotency check
    existing = await db.execute(
        select(MedicationAdministration).where(
            MedicationAdministration.idempotency_key == body.idempotency_key
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Duplicate administration record.")

    admin_record = MedicationAdministration(
        id=uuid.uuid4(),
        idempotency_key=body.idempotency_key,
        patient_id=uuid.UUID(body.patient_id),
        prescription_id=uuid.UUID(body.prescription_id),
        prescription_item_id=uuid.UUID(body.prescription_item_id) if body.prescription_item_id else None,
        medication_id=uuid.UUID(body.medication_id) if body.medication_id and len(body.medication_id) == 36 else uuid.UUID("00000000-0000-0000-0000-000000000100"),
        batch_id=uuid.UUID(body.batch_id) if body.batch_id else None,
        nurse_id=current_user.id,
        verification_session_id=uuid.UUID(body.verification_session_id),
        dosage_given=body.dosage_given or "Per prescription",
        route_given=body.route_given or "oral",
        status="administered",
        administered_at=datetime.now(timezone.utc),
        nurse_confirmation_text=body.nurse_confirmation_text,
        notes=body.notes,
    )
    db.add(admin_record)

    await audit(
        db, action="administration.confirmed", outcome="success",
        user_id=str(current_user.id), user_role=current_user.role.value,
        patient_id=body.patient_id, prescription_id=body.prescription_id,
        medication_id=body.medication_id, verification_id=body.verification_session_id,
        administration_id=str(admin_record.id),
        details={"dosage_given": body.dosage_given, "route_given": body.route_given},
    )
    await db.commit()

    return {
        "message": "Medication administration recorded successfully.",
        "administration_id": str(admin_record.id),
        "administered_at": admin_record.administered_at.isoformat(),
    }


@router.post("/not-administered", status_code=201)
async def record_not_administered(
    body: NotAdministeredRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_clinical_staff),
):
    """Record that medication was NOT administered with documented reason."""
    existing = await db.execute(
        select(MedicationAdministration).where(
            MedicationAdministration.idempotency_key == body.idempotency_key
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Record already exists.")

    admin_record = MedicationAdministration(
        id=uuid.uuid4(),
        idempotency_key=body.idempotency_key,
        patient_id=uuid.UUID(body.patient_id),
        prescription_id=uuid.UUID(body.prescription_id),
        medication_id=uuid.UUID(body.medication_id),
        nurse_id=current_user.id,
        verification_session_id=uuid.UUID(body.verification_session_id) if body.verification_session_id else None,
        dosage_given="N/A",
        route_given="N/A",
        status="not_administered",
        not_administered_reason=body.reason,
        not_administered_notes=body.notes,
        administered_at=datetime.now(timezone.utc),
    )
    db.add(admin_record)

    await audit(
        db, action="administration.not_administered", outcome="success",
        user_id=str(current_user.id), user_role=current_user.role.value,
        patient_id=body.patient_id, prescription_id=body.prescription_id,
        medication_id=body.medication_id, administration_id=str(admin_record.id),
        details={"reason": body.reason},
    )
    await db.commit()
    return {"message": "Not-administered record saved.", "id": str(admin_record.id)}


@router.get("")
async def list_administrations(
    patient_id: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(MedicationAdministration)
    if patient_id:
        query = query.where(MedicationAdministration.patient_id == patient_id)
    query = query.order_by(MedicationAdministration.administered_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    records = result.scalars().all()
    return [
        {
            "id": str(r.id),
            "patient_id": str(r.patient_id),
            "medication_id": str(r.medication_id),
            "prescription_id": str(r.prescription_id),
            "nurse_id": str(r.nurse_id),
            "status": r.status,
            "dosage_given": r.dosage_given,
            "route_given": r.route_given,
            "administered_at": r.administered_at.isoformat(),
            "not_administered_reason": r.not_administered_reason,
        }
        for r in records
    ]
