"""Patient CRUD + QR code endpoints."""

import base64
import io
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse, JSONResponse
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.patient import Patient, PatientConsent
from app.models.user import User
from app.models.allergy import PatientAllergy
from app.models.prescription import Prescription, PrescriptionItem
from app.models.administration import MedicationAdministration
from app.schemas.patient import PatientCreate, PatientOut, PatientUpdate, AllergyCreate, AllergyOut
from app.security.dependencies import get_current_user
from app.audit.logger import audit
from app.utils.id_generator import generate_patient_id
from app.core.config import get_settings

settings = get_settings()
router = APIRouter()


# â”€â”€ Patient CRUD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

@router.post("", response_model=PatientOut, status_code=201)
async def register_patient(
    body: PatientCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patient_id_str = generate_patient_id()

    # Auto-generate unique identifiers to avoid duplicate key errors
    import random, string
    def rand_suffix(n=6):
        return ''.join(random.choices(string.ascii_uppercase + string.digits, k=n))

    hrn = body.hospital_registration_number or f"HRN-{rand_suffix()}"
    mrn = body.medical_record_number or f"MRN-{rand_suffix()}"

    patient = Patient(
        id=uuid.uuid4(),
        patient_id=patient_id_str,
        hospital_id=uuid.UUID(body.hospital_id),
        medical_record_number=mrn,
        hospital_registration_number=hrn,
        full_name=body.full_name,
        date_of_birth=body.date_of_birth,
        gender=body.gender,
        blood_group=body.blood_group,
        phone=body.phone,
        address=body.address,
        emergency_contact_name=body.emergency_contact_name,
        emergency_contact_phone=body.emergency_contact_phone,
        existing_conditions=body.existing_conditions,
    )
    db.add(patient)
    await audit(
        db, action="patient.registered", outcome="success",
        user_id=str(current_user.id), user_role=current_user.role.value,
        patient_id=str(patient.id), hospital_id=body.hospital_id,
    )
    await db.commit()
    await db.refresh(patient)
    return _patient_to_out(patient)


@router.get("", response_model=List[PatientOut])
async def list_patients(
    search: Optional[str] = Query(None),
    hospital_id: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Patient).where(Patient.deleted_at == None)
    if current_user.hospital_id:
        query = query.where(Patient.hospital_id == current_user.hospital_id)
    elif hospital_id:
        query = query.where(Patient.hospital_id == uuid.UUID(hospital_id))
    if search:
        query = query.where(
            or_(
                Patient.full_name.ilike(f"%{search}%"),
                Patient.patient_id.ilike(f"%{search}%"),
                Patient.medical_record_number.ilike(f"%{search}%"),
            )
        )
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return [_patient_to_out(p) for p in result.scalars().all()]


@router.get("/{patient_id}/qr-code")
async def get_patient_qr_code(
    patient_id: str,
    format: str = Query("png", description="png or base64"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Generate a QR code that encodes the patient's public scan URL.
    Scanning the QR opens /patient-scan/{patient_id} which shows full patient details.

    The QR encodes: http://localhost:3000/patient-scan/{patient_id}
    """
    patient = await _get_patient_or_404(db, patient_id, current_user)

    try:
        import qrcode
        from qrcode.image.pil import PilImage
    except ImportError:
        raise HTTPException(status_code=500, detail="qrcode library not installed.")

    # The URL the QR code will open when scanned
    frontend_url = settings.ALLOWED_ORIGINS.split(",")[0].strip()
    scan_url = f"{frontend_url}/patient-scan/{patient_id}"

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=4,
    )
    qr.add_data(scan_url)
    qr.make(fit=True)

    img = qr.make_image(fill_color="#1e3a8a", back_color="white")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    if format == "base64":
        b64 = base64.b64encode(buf.read()).decode()
        return {
            "patient_id": patient_id,
            "patient_name": patient.full_name.replace("[DEMO] ", ""),
            "scan_url": scan_url,
            "qr_base64": f"data:image/png;base64,{b64}",
        }

    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="image/png",
        headers={
            "Content-Disposition": f'attachment; filename="patient-qr-{patient.patient_id}.png"'
        },
    )


@router.get("/{patient_id}/full-details")
async def get_patient_full_details(
    patient_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Return complete patient details including allergies, active prescriptions,
    and recent administrations â€” used by the QR scan page.
    """
    patient = await _get_patient_or_404(db, patient_id, current_user)

    # Allergies
    allergy_result = await db.execute(
        select(PatientAllergy).where(PatientAllergy.patient_id == patient.id)
    )
    allergies = allergy_result.scalars().all()

    # Prescriptions + items
    rx_result = await db.execute(
        select(Prescription)
        .options(selectinload(Prescription.items))
        .where(Prescription.patient_id == patient.id)
        .order_by(Prescription.created_at.desc())
        .limit(10)
    )
    prescriptions = rx_result.scalars().all()

    # Recent administrations (last 10)
    admin_result = await db.execute(
        select(MedicationAdministration)
        .where(MedicationAdministration.patient_id == patient.id)
        .order_by(MedicationAdministration.administered_at.desc())
        .limit(10)
    )
    administrations = admin_result.scalars().all()

    await audit(
        db, action="patient.qr_scanned", outcome="success",
        user_id=str(current_user.id), user_role=current_user.role.value,
        patient_id=str(patient.id),
    )
    await db.commit()

    return {
        "patient": _patient_to_out(patient).model_dump(),
        "allergies": [
            {
                "allergen": a.allergen,
                "allergen_type": a.allergen_type,
                "reaction": a.reaction,
                "severity": a.severity if isinstance(a.severity, str) else a.severity.value,
            }
            for a in allergies
        ],
        "prescriptions": [
            {
                "id": str(rx.id),
                "prescription_number": rx.prescription_number,
                "status": rx.status if isinstance(rx.status, str) else rx.status.value,
                "diagnosis": rx.diagnosis,
                "start_date": str(rx.start_date),
                "end_date": str(rx.end_date) if rx.end_date else None,
                "items": [
                    {
                        "medication_name": item.medication_name,
                        "generic_name": item.generic_name,
                        "dosage": item.dosage,
                        "strength": item.strength,
                        "route": item.route if isinstance(item.route, str) else item.route.value,
                        "frequency": item.frequency,
                    }
                    for item in rx.items
                ],
            }
            for rx in prescriptions
        ],
        "recent_administrations": [
            {
                "administered_at": adm.administered_at.isoformat(),
                "status": adm.status if isinstance(adm.status, str) else adm.status.value,
                "dosage_given": adm.dosage_given,
                "route_given": adm.route_given,
            }
            for adm in administrations
        ],
    }


@router.get("/{patient_id}", response_model=PatientOut)
async def get_patient(
    patient_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patient = await _get_patient_or_404(db, patient_id, current_user)
    return _patient_to_out(patient)


@router.put("/{patient_id}", response_model=PatientOut)
async def update_patient(
    patient_id: str,
    body: PatientUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patient = await _get_patient_or_404(db, patient_id, current_user)
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(patient, field, value)
    db.add(patient)
    await audit(
        db, action="patient.updated", outcome="success",
        user_id=str(current_user.id), user_role=current_user.role.value,
        patient_id=str(patient.id),
    )
    await db.commit()
    await db.refresh(patient)
    return _patient_to_out(patient)


@router.get("/{patient_id}/allergies", response_model=List[AllergyOut])
async def get_allergies(
    patient_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patient = await _get_patient_or_404(db, patient_id, current_user)
    result = await db.execute(
        select(PatientAllergy).where(PatientAllergy.patient_id == patient.id)
    )
    allergies = result.scalars().all()
    return [
        AllergyOut(
            id=str(a.id),
            allergen=a.allergen,
            allergen_type=a.allergen_type,
            reaction=a.reaction,
            severity=a.severity if isinstance(a.severity, str) else a.severity.value,
            notes=a.notes,
        )
        for a in allergies
    ]


@router.post("/{patient_id}/allergies", response_model=AllergyOut, status_code=201)
async def add_allergy(
    patient_id: str,
    body: AllergyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    patient = await _get_patient_or_404(db, patient_id, current_user)
    allergy = PatientAllergy(
        id=uuid.uuid4(),
        patient_id=patient.id,
        allergen=body.allergen,
        allergen_type=body.allergen_type,
        reaction=body.reaction,
        severity=body.severity,
        notes=body.notes,
    )
    db.add(allergy)
    await audit(
        db, action="patient.allergy_added", outcome="success",
        user_id=str(current_user.id), user_role=current_user.role.value,
        patient_id=str(patient.id),
    )
    await db.commit()
    await db.refresh(allergy)
    return AllergyOut(
        id=str(allergy.id),
        allergen=allergy.allergen,
        allergen_type=allergy.allergen_type,
        reaction=allergy.reaction,
        severity=allergy.severity if isinstance(allergy.severity, str) else allergy.severity.value,
        notes=allergy.notes,
    )


# â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async def _get_patient_or_404(
    db: AsyncSession, patient_id: str, current_user: User
) -> Patient:
    result = await db.execute(
        select(Patient).where(
            Patient.id == patient_id,
            Patient.deleted_at == None,
        )
    )
    patient = result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")
    if current_user.hospital_id and patient.hospital_id != current_user.hospital_id:
        raise HTTPException(status_code=403, detail="Access denied.")
    return patient


def _patient_to_out(p: Patient) -> PatientOut:
    return PatientOut(
        id=str(p.id),
        patient_id=p.patient_id,
        full_name=p.full_name,
        date_of_birth=p.date_of_birth,
        gender=p.gender if isinstance(p.gender, str) else (p.gender.value if p.gender else None),
        blood_group=p.blood_group if isinstance(p.blood_group, str) else (p.blood_group.value if p.blood_group else None),
        phone=p.phone,
        address=p.address,
        emergency_contact_name=p.emergency_contact_name,
        emergency_contact_phone=p.emergency_contact_phone,
        existing_conditions=p.existing_conditions,
        medical_record_number=p.medical_record_number,
        hospital_registration_number=p.hospital_registration_number,
        is_active=p.is_active,
        biometric_enrolled=p.biometric_enrolled,
        hospital_id=str(p.hospital_id),
    )

