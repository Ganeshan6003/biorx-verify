import uuid
from typing import Optional
from datetime import date, datetime
from enum import Enum as PyEnum
from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.db_types import UUIDType


class Gender(str, PyEnum):
    MALE = "male"; FEMALE = "female"; OTHER = "other"; PREFER_NOT_TO_SAY = "prefer_not_to_say"

class BloodGroup(str, PyEnum):
    A_POS="A+"; A_NEG="A-"; B_POS="B+"; B_NEG="B-"
    AB_POS="AB+"; AB_NEG="AB-"; O_POS="O+"; O_NEG="O-"; UNKNOWN="unknown"


class Patient(Base):
    __tablename__ = "patients"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    hospital_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("hospitals.id"), nullable=False)
    medical_record_number: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    hospital_registration_number: Mapped[Optional[str]] = mapped_column(String(100), unique=True, nullable=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    date_of_birth: Mapped[date] = mapped_column(Date, nullable=False)
    gender: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    blood_group: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    emergency_contact_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    emergency_contact_phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    existing_conditions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    biometric_enrolled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    hospital: Mapped["Hospital"] = relationship("Hospital", back_populates="patients")  # type: ignore
    consents: Mapped[list["PatientConsent"]] = relationship("PatientConsent", back_populates="patient")
    allergies: Mapped[list["PatientAllergy"]] = relationship("PatientAllergy", back_populates="patient")  # type: ignore
    prescriptions: Mapped[list["Prescription"]] = relationship("Prescription", back_populates="patient")  # type: ignore
    biometric_template: Mapped[Optional["BiometricTemplate"]] = relationship("BiometricTemplate", back_populates="patient", uselist=False)  # type: ignore
    administrations: Mapped[list["MedicationAdministration"]] = relationship("MedicationAdministration", back_populates="patient")  # type: ignore


class PatientConsent(Base):
    __tablename__ = "patient_consents"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("patients.id"), nullable=False)
    consent_type: Mapped[str] = mapped_column(String(100), nullable=False)
    consented: Mapped[bool] = mapped_column(Boolean, nullable=False)
    consented_by: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    witnessed_by: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    patient: Mapped["Patient"] = relationship("Patient", back_populates="consents")
