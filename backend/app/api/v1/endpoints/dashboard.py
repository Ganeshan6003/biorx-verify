"""Dashboard statistics endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date, timedelta

from app.core.database import get_db
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.models.prescription import Prescription
from app.models.medication import Medication
from app.models.administration import MedicationAdministration
from app.models.verification import VerificationSession
from app.models.alert import SafetyAlert
from app.models.audit import AuditLog
from app.security.dependencies import get_current_user

router = APIRouter()


@router.get("/statistics")
async def get_statistics(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    hospital_filter = current_user.hospital_id

    async def count(model, *conditions):
        q = select(func.count()).select_from(model)
        for c in conditions:
            q = q.where(c)
        result = await db.execute(q)
        return result.scalar()

    # Patients
    p_conditions = [Patient.deleted_at == None]
    if hospital_filter:
        p_conditions.append(Patient.hospital_id == hospital_filter)
    total_patients = await count(Patient, *p_conditions)

    # Users by role
    doctor_count = await count(User, User.role == UserRole.DOCTOR, User.is_active == True)
    nurse_count = await count(User, User.role == UserRole.NURSE, User.is_active == True)
    pharmacist_count = await count(User, User.role == UserRole.PHARMACIST, User.is_active == True)

    # Prescriptions
    rx_conditions = [Prescription.status == "active"]
    if hospital_filter:
        rx_conditions.append(Prescription.hospital_id == hospital_filter)
    active_prescriptions = await count(Prescription, *rx_conditions)

    # Medications
    med_conditions = [Medication.is_active == True]
    if hospital_filter:
        med_conditions.append(Medication.hospital_id == hospital_filter)
    total_medications = await count(Medication, *med_conditions)

    # Administration stats
    successful_admin = await count(
        MedicationAdministration,
        MedicationAdministration.status == "administered",
    )

    successful_verifications = await count(
        VerificationSession,
        VerificationSession.overall_status == "VERIFIED",
    )
    failed_verifications = await count(
        VerificationSession,
        VerificationSession.overall_status != "VERIFIED",
        VerificationSession.overall_status != "SYSTEM_ERROR",
    )

    # Alerts
    unack_alerts = await count(SafetyAlert, SafetyAlert.acknowledged == False)

    return {
        "total_patients": total_patients,
        "total_doctors": doctor_count,
        "total_nurses": nurse_count,
        "total_pharmacists": pharmacist_count,
        "active_prescriptions": active_prescriptions,
        "total_medications": total_medications,
        "successful_administrations": successful_admin,
        "successful_verifications": successful_verifications,
        "failed_verifications": failed_verifications,
        "unacknowledged_alerts": unack_alerts,
    }


@router.get("/recent-activities")
async def recent_activities(
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = (
        select(AuditLog)
        .order_by(AuditLog.created_at.desc())
        .limit(limit)
    )
    if current_user.hospital_id:
        query = query.where(AuditLog.hospital_id == current_user.hospital_id)
    result = await db.execute(query)
    logs = result.scalars().all()
    return [
        {
            "id": str(log.id),
            "action": log.action,
            "outcome": log.outcome,
            "user_role": log.user_role,
            "patient_id": str(log.patient_id) if log.patient_id else None,
            "created_at": log.created_at.isoformat(),
        }
        for log in logs
    ]
