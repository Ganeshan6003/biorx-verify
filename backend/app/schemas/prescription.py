"""Prescription schemas."""

from datetime import date
from typing import Optional, List
from pydantic import BaseModel


class PrescriptionItemCreate(BaseModel):
    medication_id: Optional[str] = None
    medication_name: str
    generic_name: Optional[str] = None
    dosage: str
    strength: str
    route: str
    frequency: str
    administration_times: Optional[str] = None  # JSON string
    duration_days: Optional[int] = None
    quantity: Optional[int] = None
    special_instructions: Optional[str] = None


class PrescriptionCreate(BaseModel):
    patient_id: str
    hospital_id: str
    diagnosis: Optional[str] = None
    notes: Optional[str] = None
    start_date: date
    end_date: Optional[date] = None
    items: List[PrescriptionItemCreate]


class PrescriptionItemOut(BaseModel):
    id: str
    medication_name: str
    generic_name: Optional[str]
    dosage: str
    strength: str
    route: str
    frequency: str
    administration_times: Optional[str]
    duration_days: Optional[int]
    quantity: Optional[int]
    special_instructions: Optional[str]
    is_active: bool

    class Config:
        from_attributes = True


class PrescriptionOut(BaseModel):
    id: str
    prescription_number: str
    patient_id: str
    doctor_id: str
    hospital_id: str
    status: str
    diagnosis: Optional[str]
    notes: Optional[str]
    start_date: date
    end_date: Optional[date]
    is_active: bool
    items: List[PrescriptionItemOut] = []

    class Config:
        from_attributes = True


class DiscontinueRequest(BaseModel):
    reason: str
