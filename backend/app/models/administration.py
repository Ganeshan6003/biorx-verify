import uuid
from typing import Optional
from datetime import datetime
from enum import Enum as PyEnum
from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.db_types import UUIDType


class AdministrationStatus(str, PyEnum):
    ADMINISTERED="administered"; NOT_ADMINISTERED="not_administered"; PARTIAL="partial"

class NotAdministeredReason(str, PyEnum):
    PATIENT_REFUSAL="patient_refusal"; MEDICATION_UNAVAILABLE="medication_unavailable"
    CLINICAL_HOLD="clinical_hold"; PATIENT_CONDITION_CHANGED="patient_condition_changed"
    ALLERGIC_REACTION_RISK="allergic_reaction_risk"; WRONG_MEDICATION_DETECTED="wrong_medication_detected"
    OTHER="other"


class MedicationAdministration(Base):
    __tablename__ = "medication_administrations"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    idempotency_key: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("patients.id"), nullable=False, index=True)
    prescription_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("prescriptions.id"), nullable=False)
    prescription_item_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("prescription_items.id"), nullable=True)
    medication_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("medications.id"), nullable=False)
    batch_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("medication_batches.id"), nullable=True)
    nurse_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("users.id"), nullable=False)
    verification_session_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("verification_sessions.id"), nullable=True)
    dosage_given: Mapped[str] = mapped_column(String(100), nullable=False)
    route_given: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False)
    not_administered_reason: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    not_administered_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    administered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    nurse_confirmation_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    patient: Mapped["Patient"] = relationship("Patient", back_populates="administrations")  # type: ignore
    prescription: Mapped["Prescription"] = relationship("Prescription", back_populates="administrations")  # type: ignore
