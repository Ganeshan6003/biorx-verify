import uuid
from typing import Optional
from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.core.db_types import UUIDType


class BarcodeScan(Base):
    __tablename__ = "barcode_scans"
    id: Mapped[uuid.UUID] = mapped_column(UUIDType, primary_key=True, default=uuid.uuid4)
    session_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("verification_sessions.id"), nullable=True)
    scanned_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("users.id"), nullable=True)
    barcode_value: Mapped[str] = mapped_column(String(500), nullable=False)
    barcode_format: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    resolved_medication_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("medications.id"), nullable=True)
    resolved_batch_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUIDType, ForeignKey("medication_batches.id"), nullable=True)
    scan_result: Mapped[str] = mapped_column(String(100), nullable=False, default="unknown")
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
