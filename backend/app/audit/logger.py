"""
Audit logging service.

Rules:
- Append-only: never update or delete audit rows.
- Never log passwords, raw tokens, biometric embeddings, or unnecessary PII.
- Timestamps in UTC.
"""

import json
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditLog


async def audit(
    db: AsyncSession,
    *,
    action: str,
    outcome: str,
    user_id: Optional[str] = None,
    user_role: Optional[str] = None,
    patient_id: Optional[str] = None,
    prescription_id: Optional[str] = None,
    medication_id: Optional[str] = None,
    verification_id: Optional[str] = None,
    administration_id: Optional[str] = None,
    hospital_id: Optional[str] = None,
    details: Optional[dict] = None,
    failure_reason: Optional[str] = None,
    ip_address: Optional[str] = None,
    device_info: Optional[str] = None,
) -> AuditLog:
    """
    Create and persist an immutable audit log entry.
    Caller must commit the session after this call.
    """
    log = AuditLog(
        id=uuid.uuid4(),
        user_id=uuid.UUID(user_id) if user_id else None,
        user_role=user_role,
        patient_id=uuid.UUID(patient_id) if patient_id else None,
        prescription_id=uuid.UUID(prescription_id) if prescription_id else None,
        medication_id=uuid.UUID(medication_id) if medication_id else None,
        verification_id=uuid.UUID(verification_id) if verification_id else None,
        administration_id=uuid.UUID(administration_id) if administration_id else None,
        hospital_id=uuid.UUID(hospital_id) if hospital_id else None,
        action=action,
        outcome=outcome,
        details=json.dumps(details) if details else None,
        failure_reason=failure_reason,
        ip_address=ip_address,
        device_info=device_info,
    )
    db.add(log)
    return log
