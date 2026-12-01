import uuid
from typing import Optional
from enum import Enum as PyEnum
from sqlalchemy import Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.db_types import UUIDType


class AllergySeverity(str, PyEnum):
    MILD="mild"; MODERATE="moderate"; SEVERE="severe"
    LIFE_THREATENING="life_threatening"; UNKNOWN="unknown"


class PatientAllergy(Base):
    __tablename__ = "patient_allergies"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("patients.id"), nullable=False, index=True)
    allergen: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    allergen_type: Mapped[str] = mapped_column(String(100), nullable=False, default="drug")
    reaction: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    severity: Mapped[str] = mapped_column(String(50), default="unknown", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    verified_by: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    patient: Mapped["Patient"] = relationship("Patient", back_populates="allergies")  # type: ignore
