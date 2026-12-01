import uuid
from typing import Optional
from datetime import date, datetime
from enum import Enum as PyEnum
from sqlalchemy import Boolean, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.db_types import UUIDType


class DosageForm(str, PyEnum):
    TABLET="tablet"; CAPSULE="capsule"; LIQUID="liquid"; INJECTION="injection"
    CREAM="cream"; OINTMENT="ointment"; PATCH="patch"; INHALER="inhaler"
    DROPS="drops"; SUPPOSITORY="suppository"; OTHER="other"


class Medication(Base):
    __tablename__ = "medications"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    hospital_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("hospitals.id"), nullable=False)
    medicine_code: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    generic_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    brand_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    manufacturer: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    dosage_form: Mapped[str] = mapped_column(String(50), nullable=False)
    strength: Mapped[str] = mapped_column(String(100), nullable=False)
    route_of_administration: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    storage_location: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    reorder_level: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    stock_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_recalled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    barcode: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True, index=True)
    qr_code: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    batches: Mapped[list["MedicationBatch"]] = relationship("MedicationBatch", back_populates="medication")
    prescription_items: Mapped[list["PrescriptionItem"]] = relationship("PrescriptionItem", back_populates="medication")  # type: ignore


class MedicationBatch(Base):
    __tablename__ = "medication_batches"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    medication_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("medications.id"), nullable=False)
    batch_number: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    barcode: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True, index=True)
    manufacturing_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_quarantined: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_recalled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    medication: Mapped["Medication"] = relationship("Medication", back_populates="batches")
