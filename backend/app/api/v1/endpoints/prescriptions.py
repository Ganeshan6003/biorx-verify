"""Prescription management endpoints."""

import uuid
from datetime import datetime, date, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.prescription import (
    Prescription, PrescriptionItem
)
from app.models.patient import Patient
from app.models.allergy import PatientAllergy
from app.models.user import User
from app.schemas.prescription import (
    PrescriptionCreate, PrescriptionOut, PrescriptionItemOut, DiscontinueRequest
)
from app.security.dependencies import get_current_user
from app.audit.logger import audit
from app.utils.id_generator import generate_prescription_number

router = APIRouter()


@router.post("", response_model=PrescriptionOut, status_code=201)
async def create_prescription(
    body: PrescriptionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not body.items:
        raise HTTPException(status_code=400, detail="Prescription must contain at least one item.")

    # Validate patient exists
    pat_result = await db.execute(select(Patient).where(Patient.id == body.patient_id))
    patient = pat_result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")

    # Allergy check for each item
    allergy_result = await db.execute(
        select(PatientAllergy).where(
            PatientAllergy.patient_id == body.patient_id,
            PatientAllergy.allergen_type == "drug",
        )
    )
    allergies = allergy_result.scalars().all()
    allergen_names = {a.allergen.lower() for a in allergies}

    warnings = []
    for item in body.items:
        name_lower = item.medication_name.lower()
        generic_lower = (item.generic_name or "").lower()
        for allergen in allergen_names:
            if allergen in name_lower or allergen in generic_lower:
                warnings.append(
                    f"Allergy warning: '{item.medication_name}' may conflict with known allergen '{allergen}'."
                )

    prescription_number = generate_prescription_number()

    prescription = Prescription(
        id=uuid.uuid4(),
        prescription_number=prescription_number,
        patient_id=uuid.UUID(body.patient_id),
        doctor_id=current_user.id,
        hospital_id=uuid.UUID(body.hospital_id),
        status="active",        diagnosis=body.diagnosis,
        notes=body.notes,
        start_date=body.start_date,
        end_date=body.end_date,
        is_active=True,
    )
    db.add(prescription)
    await db.flush()  # Get prescription.id before adding items

    items_out = []
    for item_body in body.items:
        item = PrescriptionItem(
            id=uuid.uuid4(),
            prescription_id=prescription.id,
            medication_id=uuid.UUID(item_body.medication_id) if item_body.medication_id else None,
            medication_name=item_body.medication_name,
            generic_name=item_body.generic_name,
            dosage=item_body.dosage,
            strength=item_body.strength,
            route=item_body.route,
            frequency=item_body.frequency,
            administration_times=item_body.administration_times,
            duration_days=item_body.duration_days,
            quantity=item_body.quantity,
            special_instructions=item_body.special_instructions,
            is_active=True,
        )
        db.add(item)
        items_out.append(item)

    await audit(
        db,
        action="prescription.created",
        outcome="success",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        patient_id=body.patient_id,
        prescription_id=str(prescription.id),
        hospital_id=body.hospital_id,
        details={"warnings": warnings},
    )
    await db.commit()
    await db.refresh(prescription)

    return _prescription_to_out(prescription, items_out)


@router.get("", response_model=List[PrescriptionOut])
async def list_prescriptions(
    patient_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = (
        select(Prescription)
        .options(selectinload(Prescription.items))
    )
    if patient_id:
        query = query.where(Prescription.patient_id == patient_id)
    if status:
        query = query.where(Prescription.status == status)
    if current_user.hospital_id:
        query = query.where(Prescription.hospital_id == current_user.hospital_id)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    prescriptions = result.scalars().all()
    return [_prescription_to_out(p, p.items) for p in prescriptions]


@router.get("/{prescription_id}", response_model=PrescriptionOut)
async def get_prescription(
    prescription_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Prescription)
        .options(selectinload(Prescription.items))
        .where(Prescription.id == prescription_id)
    )
    prescription = result.scalar_one_or_none()
    if not prescription:
        raise HTTPException(status_code=404, detail="Prescription not found.")
    return _prescription_to_out(prescription, prescription.items)


@router.post("/{prescription_id}/discontinue")
async def discontinue_prescription(
    prescription_id: str,
    body: DiscontinueRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Prescription).where(Prescription.id == prescription_id)
    )
    prescription = result.scalar_one_or_none()
    if not prescription:
        raise HTTPException(status_code=404, detail="Prescription not found.")

    prescription.status = "discontinued"
    prescription.is_active = False
    prescription.discontinued_reason = body.reason
    prescription.discontinued_at = datetime.now(timezone.utc)
    prescription.discontinued_by = current_user.id
    db.add(prescription)

    await audit(
        db,
        action="prescription.discontinued",
        outcome="success",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        prescription_id=prescription_id,
        details={"reason": body.reason},
    )
    await db.commit()
    return {"message": "Prescription discontinued.", "id": prescription_id}


# â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€


def _prescription_to_out(prescription: Prescription, items) -> PrescriptionOut:
    return PrescriptionOut(
        id=str(prescription.id),
        prescription_number=prescription.prescription_number,
        patient_id=str(prescription.patient_id),
        doctor_id=str(prescription.doctor_id),
        hospital_id=str(prescription.hospital_id),
        status=prescription.status if isinstance(prescription.status, str) else prescription.status.value,
        diagnosis=prescription.diagnosis,
        notes=prescription.notes,
        start_date=prescription.start_date,
        end_date=prescription.end_date,
        is_active=prescription.is_active,
        items=[
            PrescriptionItemOut(
                id=str(i.id),
                medication_name=i.medication_name,
                generic_name=i.generic_name,
                dosage=i.dosage,
                strength=i.strength,
                route=i.route if isinstance(i.route, str) else i.route.value,
                frequency=i.frequency,
                administration_times=i.administration_times,
                duration_days=i.duration_days,
                quantity=i.quantity,
                special_instructions=i.special_instructions,
                is_active=i.is_active,
            )
            for i in items
        ],
    )

