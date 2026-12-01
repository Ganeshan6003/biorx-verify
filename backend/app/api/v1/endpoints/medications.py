"""Medication inventory and barcode scanning endpoints."""

import uuid
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.medication import Medication, MedicationBatch
from app.models.user import User
from app.schemas.medication import (
    MedicationCreate, MedicationOut,
    BatchCreate, BatchOut,
    BarcodeScanRequest,
)
from app.security.dependencies import get_current_user, require_pharmacist, require_admin
from app.audit.logger import audit

router = APIRouter()


@router.post("", response_model=MedicationOut, status_code=201)
async def add_medication(
    body: MedicationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_pharmacist),
):
    # Check for duplicate code
    existing = await db.execute(
        select(Medication).where(Medication.medicine_code == body.medicine_code)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Medicine code already exists.")

    med = Medication(
        id=uuid.uuid4(),
        hospital_id=uuid.UUID(body.hospital_id),
        medicine_code=body.medicine_code,
        generic_name=body.generic_name,
        brand_name=body.brand_name,
        manufacturer=body.manufacturer,
        dosage_form=body.dosage_form,
        strength=body.strength,
        route_of_administration=body.route_of_administration,
        storage_location=body.storage_location,
        reorder_level=body.reorder_level,
        stock_quantity=body.stock_quantity,
        barcode=body.barcode,
        description=body.description,
        is_active=True,
        is_recalled=False,
    )
    db.add(med)
    await audit(
        db,
        action="medication.added",
        outcome="success",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        medication_id=str(med.id),
        hospital_id=body.hospital_id,
    )
    await db.commit()
    await db.refresh(med)
    return _med_to_out(med)


@router.get("", response_model=List[MedicationOut])
async def list_medications(
    search: Optional[str] = Query(None),
    hospital_id: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Medication).where(Medication.deleted_at == None)
    if current_user.hospital_id:
        query = query.where(Medication.hospital_id == current_user.hospital_id)
    elif hospital_id:
        query = query.where(Medication.hospital_id == uuid.UUID(hospital_id))
    if search:
        query = query.where(
            or_(
                Medication.generic_name.ilike(f"%{search}%"),
                Medication.brand_name.ilike(f"%{search}%"),
                Medication.medicine_code.ilike(f"%{search}%"),
            )
        )
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return [_med_to_out(m) for m in result.scalars().all()]


@router.get("/expiring", response_model=List[BatchOut])
async def expiring_batches(
    days: int = Query(30),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from datetime import timedelta
    threshold = date.today() + timedelta(days=days)
    result = await db.execute(
        select(MedicationBatch).where(
            MedicationBatch.expiry_date <= threshold,
            MedicationBatch.expiry_date >= date.today(),
            MedicationBatch.is_quarantined == False,
        )
    )
    batches = result.scalars().all()
    return [_batch_to_out(b) for b in batches]


@router.get("/{medication_id}", response_model=MedicationOut)
async def get_medication(
    medication_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Medication).where(Medication.id == medication_id)
    )
    med = result.scalar_one_or_none()
    if not med:
        raise HTTPException(status_code=404, detail="Medication not found.")
    return _med_to_out(med)


@router.post("/batches", response_model=BatchOut, status_code=201)
async def add_batch(
    body: BatchCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_pharmacist),
):
    batch = MedicationBatch(
        id=uuid.uuid4(),
        medication_id=uuid.UUID(body.medication_id),
        batch_number=body.batch_number,
        barcode=body.barcode,
        manufacturing_date=body.manufacturing_date,
        expiry_date=body.expiry_date,
        quantity=body.quantity,
        is_quarantined=False,
        is_recalled=False,
    )
    db.add(batch)
    await db.commit()
    await db.refresh(batch)
    return _batch_to_out(batch)


@router.post("/scan")
async def scan_barcode(
    body: BarcodeScanRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Look up a barcode against medication and batch records.
    Returns full medication info including batch, expiry, recall status.
    """
    # Try batch barcode first
    batch_result = await db.execute(
        select(MedicationBatch).where(MedicationBatch.barcode == body.barcode)
    )
    batch = batch_result.scalar_one_or_none()

    if batch:
        med_result = await db.execute(
            select(Medication).where(Medication.id == batch.medication_id)
        )
        medication = med_result.scalar_one_or_none()
    else:
        # Try product barcode
        med_result2 = await db.execute(
            select(Medication).where(Medication.barcode == body.barcode)
        )
        medication = med_result2.scalar_one_or_none()

    await audit(
        db,
        action="medication.scanned",
        outcome="success" if medication else "failure",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        medication_id=str(medication.id) if medication else None,
        details={"barcode": body.barcode, "found": medication is not None},
    )
    await db.commit()

    if not medication:
        return {
            "found": False,
            "barcode": body.barcode,
            "error": "Barcode not found in inventory.",
        }

    today = date.today()
    expired = batch.expiry_date < today if batch else False
    recalled = medication.is_recalled or (batch.is_recalled if batch else False)
    quarantined = batch.is_quarantined if batch else False

    return {
        "found": True,
        "barcode": body.barcode,
        "medication": _med_to_out(medication).model_dump(),
        "batch": _batch_to_out(batch).model_dump() if batch else None,
        "alerts": {
            "expired": expired,
            "recalled": recalled,
            "quarantined": quarantined,
        },
    }


# ── Helpers ───────────────────────────────────────────────────────────────


def _med_to_out(m: Medication) -> MedicationOut:
    return MedicationOut(
        id=str(m.id),
        medicine_code=m.medicine_code,
        generic_name=m.generic_name,
        brand_name=m.brand_name,
        manufacturer=m.manufacturer,
        dosage_form=m.dosage_form.value if hasattr(m.dosage_form, "value") else m.dosage_form,
        strength=m.strength,
        route_of_administration=m.route_of_administration,
        stock_quantity=m.stock_quantity,
        reorder_level=m.reorder_level,
        barcode=m.barcode,
        is_active=m.is_active,
        is_recalled=m.is_recalled,
    )


def _batch_to_out(b: MedicationBatch) -> BatchOut:
    return BatchOut(
        id=str(b.id),
        medication_id=str(b.medication_id),
        batch_number=b.batch_number,
        barcode=b.barcode,
        expiry_date=b.expiry_date,
        quantity=b.quantity,
        is_quarantined=b.is_quarantined,
        is_recalled=b.is_recalled,
    )
