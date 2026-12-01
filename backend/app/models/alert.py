import uuid
from typing import Optional
from datetime import datetime
from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.core.db_types import UUIDType


class SafetyAlert(Base):
    __tablename__ = "safety_alerts"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    session_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("verification_sessions.id"), nullable=True)
    patient_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("patients.id"), nullable=True)
    nurse_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("users.id"), nullable=True)
    alert_level: Mapped[str] = mapped_column(String(20), nullable=False)
    alert_type: Mapped[str] = mapped_column(String(100), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    acknowledged_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)
    acknowledged_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    acknowledgment_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
