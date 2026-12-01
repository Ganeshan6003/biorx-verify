import uuid
from typing import Optional
from datetime import datetime
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, LargeBinary, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.db_types import UUIDType


class BiometricTemplate(Base):
    __tablename__ = "biometric_templates"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("patients.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    embedding_encrypted: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    embedding_dim: Mapped[int] = mapped_column(Integer, nullable=False)
    model_name: Mapped[str] = mapped_column(String(100), nullable=False, default="mock_demo")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    enrollment_quality_score: Mapped[Optional[float]] = mapped_column(nullable=True)
    enrolled_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("users.id"), nullable=True)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    patient: Mapped["Patient"] = relationship("Patient", back_populates="biometric_template")  # type: ignore
