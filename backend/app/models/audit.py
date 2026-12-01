import uuid
from typing import Optional
from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.core.db_types import UUIDType


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_role: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    patient_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)
    prescription_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)
    medication_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)
    verification_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)
    administration_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)
    action: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    outcome: Mapped[str] = mapped_column(String(100), nullable=False)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    failure_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    device_info: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    hospital_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)
