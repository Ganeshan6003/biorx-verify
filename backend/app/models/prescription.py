import uuid
from typing import Optional
from datetime import date, datetime
from enum import Enum as PyEnum
from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.db_types import UUIDType


class PrescriptionStatus(str, PyEnum):
    ACTIVE="active"; PENDING_APPROVAL="pending_approval"; COMPLETED="completed"
    DISCONTINUED="discontinued"; CANCELLED="cancelled"; EXPIRED="expired"

class RouteOfAdministration(str, PyEnum):
    ORAL="oral"; INTRAVENOUS="intravenous"; INTRAMUSCULAR="intramuscular"
    SUBCUTANEOUS="subcutaneous"; TOPICAL="topical"; INHALATION="inhalation"
    SUBLINGUAL="sublingual"; RECTAL="rectal"; NASAL="nasal"; OPHTHALMIC="ophthalmic"; OTHER="other"


class Prescription(Base):
    __tablename__ = "prescriptions"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    prescription_number: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("patients.id"), nullable=False)
    doctor_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("users.id"), nullable=False)
    hospital_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("hospitals.id"), nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="active", nullable=False)
    diagnosis: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    discontinued_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    discontinued_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    discontinued_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)

    patient: Mapped["Patient"] = relationship("Patient", back_populates="prescriptions")  # type: ignore
    items: Mapped[list["PrescriptionItem"]] = relationship("PrescriptionItem", back_populates="prescription")
    administrations: Mapped[list["MedicationAdministration"]] = relationship("MedicationAdministration", back_populates="prescription")  # type: ignore


class PrescriptionItem(Base):
    __tablename__ = "prescription_items"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    prescription_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("prescriptions.id"), nullable=False)
    medication_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("medications.id"), nullable=True)
    medication_name: Mapped[str] = mapped_column(String(255), nullable=False)
    generic_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    dosage: Mapped[str] = mapped_column(String(100), nullable=False)
    strength: Mapped[str] = mapped_column(String(100), nullable=False)
    route: Mapped[str] = mapped_column(String(50), nullable=False)
    frequency: Mapped[str] = mapped_column(String(100), nullable=False)
    administration_times: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    duration_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    quantity: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    special_instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    prescription: Mapped["Prescription"] = relationship("Prescription", back_populates="items")
    medication: Mapped[Optional["Medication"]] = relationship("Medication", back_populates="prescription_items")  # type: ignore
