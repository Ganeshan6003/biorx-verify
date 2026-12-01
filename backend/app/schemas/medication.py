"""Medication schemas."""

from datetime import date
from typing import Optional
from pydantic import BaseModel


class MedicationCreate(BaseModel):
    hospital_id: str
    medicine_code: str
    generic_name: str
    brand_name: Optional[str] = None
    manufacturer: Optional[str] = None
    dosage_form: str
    strength: str
    route_of_administration: Optional[str] = None
    storage_location: Optional[str] = None
    reorder_level: int = 10
    stock_quantity: int = 0
    barcode: Optional[str] = None
    description: Optional[str] = None


class MedicationOut(BaseModel):
    id: str
    medicine_code: str
    generic_name: str
    brand_name: Optional[str]
    manufacturer: Optional[str]
    dosage_form: str
    strength: str
    route_of_administration: Optional[str]
    stock_quantity: int
    reorder_level: int
    barcode: Optional[str]
    is_active: bool
    is_recalled: bool

    class Config:
        from_attributes = True


class BatchCreate(BaseModel):
    medication_id: str
    batch_number: str
    barcode: Optional[str] = None
    manufacturing_date: Optional[date] = None
    expiry_date: date
    quantity: int


class BatchOut(BaseModel):
    id: str
    medication_id: str
    batch_number: str
    barcode: Optional[str]
    expiry_date: date
    quantity: int
    is_quarantined: bool
    is_recalled: bool

    class Config:
        from_attributes = True


class BarcodeScanRequest(BaseModel):
    barcode: str
    session_id: Optional[str] = None
