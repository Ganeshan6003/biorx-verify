"""Patient schemas."""

from datetime import date
from typing import Optional
from pydantic import BaseModel, field_validator


class PatientCreate(BaseModel):
    full_name: str
    date_of_birth: date
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    existing_conditions: Optional[str] = None
    hospital_id: str
    medical_record_number: str
    hospital_registration_number: Optional[str] = None


class PatientUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    existing_conditions: Optional[str] = None
    is_active: Optional[bool] = None


class PatientOut(BaseModel):
    id: str
    patient_id: str
    full_name: str
    date_of_birth: date
    gender: Optional[str]
    blood_group: Optional[str]
    phone: Optional[str]
    address: Optional[str]
    emergency_contact_name: Optional[str]
    emergency_contact_phone: Optional[str]
    existing_conditions: Optional[str]
    medical_record_number: str
    hospital_registration_number: Optional[str]
    is_active: bool
    biometric_enrolled: bool
    hospital_id: str

    class Config:
        from_attributes = True


class AllergyCreate(BaseModel):
    allergen: str
    allergen_type: str = "drug"
    reaction: Optional[str] = None
    severity: str = "unknown"
    notes: Optional[str] = None


class AllergyOut(BaseModel):
    id: str
    allergen: str
    allergen_type: str
    reaction: Optional[str]
    severity: str
    notes: Optional[str]

    class Config:
        from_attributes = True
