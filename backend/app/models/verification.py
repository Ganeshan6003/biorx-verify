import uuid
from typing import Optional
from datetime import datetime
from enum import Enum as PyEnum
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.db_types import UUIDType


class VerificationStatus(str, PyEnum):
    VERIFIED="VERIFIED"; IDENTITY_REVIEW_REQUIRED="IDENTITY_REVIEW_REQUIRED"
    PRESCRIPTION_MISMATCH="PRESCRIPTION_MISMATCH"; MEDICATION_MISMATCH="MEDICATION_MISMATCH"
    ALLERGY_ALERT="ALLERGY_ALERT"; EXPIRED_MEDICATION="EXPIRED_MEDICATION"
    DUPLICATE_ADMINISTRATION="DUPLICATE_ADMINISTRATION"; INVALID_PRESCRIPTION="INVALID_PRESCRIPTION"
    LIVENESS_FAILURE="LIVENESS_FAILURE"; SYSTEM_ERROR="SYSTEM_ERROR"


class VerificationSession(Base):
    __tablename__ = "verification_sessions"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    nurse_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("users.id"), nullable=False)
    patient_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("patients.id"), nullable=True)
    prescription_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("prescriptions.id"), nullable=True)
    medication_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("medications.id"), nullable=True)
    batch_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("medication_batches.id"), nullable=True)
    overall_status: Mapped[str] = mapped_column(String(50), nullable=False, default="SYSTEM_ERROR")
    patient_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    prescription_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    medication_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    allergy_alert: Mapped[bool] = mapped_column(Boolean, default=False)
    expiry_alert: Mapped[bool] = mapped_column(Boolean, default=False)
    duplicate_alert: Mapped[bool] = mapped_column(Boolean, default=False)
    face_similarity_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    second_identifier_used: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    warnings: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    failure_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    device_info: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    result: Mapped[Optional["VerificationResult"]] = relationship("VerificationResult", back_populates="session", uselist=False)


class VerificationResult(Base):
    __tablename__ = "verification_results"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(UUIDType, ForeignKey("verification_sessions.id"), unique=True, nullable=False)
    requires_human_confirmation: Mapped[bool] = mapped_column(Boolean, default=True)
    human_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    confirmed_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, nullable=True)
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    override_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    session: Mapped["VerificationSession"] = relationship("VerificationSession", back_populates="result")
