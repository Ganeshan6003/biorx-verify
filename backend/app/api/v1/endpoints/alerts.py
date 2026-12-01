"""Safety alerts endpoints."""

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.alert import SafetyAlert
from app.models.user import User
from app.security.dependencies import get_current_user
from app.audit.logger import audit

router = APIRouter()


@router.get("")
async def list_alerts(
    acknowledged: Optional[bool] = Query(None),
    patient_id: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(SafetyAlert)
    if acknowledged is not None:
        query = query.where(SafetyAlert.acknowledged == acknowledged)
    if patient_id:
        query = query.where(SafetyAlert.patient_id == patient_id)
    query = query.order_by(SafetyAlert.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    alerts = result.scalars().all()
    return [
        {
            "id": str(a.id),
            "alert_level": a.alert_level.value,
            "alert_type": a.alert_type.value,
            "message": a.message,
            "acknowledged": a.acknowledged,
            "acknowledged_by": str(a.acknowledged_by) if a.acknowledged_by else None,
            "created_at": a.created_at.isoformat(),
        }
        for a in alerts
    ]


@router.post("/{alert_id}/acknowledge")
async def acknowledge_alert(
    alert_id: str,
    note: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(SafetyAlert).where(SafetyAlert.id == alert_id))
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")

    alert.acknowledged = True
    alert.acknowledged_by = current_user.id
    alert.acknowledged_at = datetime.now(timezone.utc)
    alert.acknowledgment_note = note
    db.add(alert)

    await audit(
        db,
        action="alert.acknowledged",
        outcome="success",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        details={"alert_id": alert_id, "note": note},
    )
    await db.commit()
    return {"message": "Alert acknowledged.", "id": alert_id}
