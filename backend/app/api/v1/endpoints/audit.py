"""Audit log read-only endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.audit import AuditLog
from app.models.user import User
from app.security.dependencies import get_current_user, require_admin

router = APIRouter()


@router.get("")
async def list_audit_logs(
    action: Optional[str] = Query(None),
    user_id: Optional[str] = Query(None),
    patient_id: Optional[str] = Query(None),
    outcome: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    query = select(AuditLog)
    if action:
        query = query.where(AuditLog.action.ilike(f"%{action}%"))
    if user_id:
        query = query.where(AuditLog.user_id == user_id)
    if patient_id:
        query = query.where(AuditLog.patient_id == patient_id)
    if outcome:
        query = query.where(AuditLog.outcome == outcome)
    if current_user.hospital_id:
        query = query.where(AuditLog.hospital_id == current_user.hospital_id)
    query = query.order_by(AuditLog.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    logs = result.scalars().all()
    return [
        {
            "id": str(log.id),
            "action": log.action,
            "outcome": log.outcome,
            "user_id": str(log.user_id) if log.user_id else None,
            "user_role": log.user_role,
            "patient_id": str(log.patient_id) if log.patient_id else None,
            "prescription_id": str(log.prescription_id) if log.prescription_id else None,
            "medication_id": str(log.medication_id) if log.medication_id else None,
            "verification_id": str(log.verification_id) if log.verification_id else None,
            "administration_id": str(log.administration_id) if log.administration_id else None,
            "failure_reason": log.failure_reason,
            "ip_address": log.ip_address,
            "created_at": log.created_at.isoformat(),
        }
        for log in logs
    ]


@router.get("/{log_id}")
async def get_audit_log(
    log_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    result = await db.execute(select(AuditLog).where(AuditLog.id == log_id))
    log = result.scalar_one_or_none()
    if not log:
        raise HTTPException(status_code=404, detail="Audit log not found.")
    return {
        "id": str(log.id),
        "action": log.action,
        "outcome": log.outcome,
        "user_id": str(log.user_id) if log.user_id else None,
        "details": log.details,
        "failure_reason": log.failure_reason,
        "created_at": log.created_at.isoformat(),
    }
