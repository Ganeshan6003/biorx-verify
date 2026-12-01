"""User management schemas."""

from typing import Optional
from pydantic import BaseModel, EmailStr


class UserCreate(BaseModel):
    email: str
    password: str
    full_name: str
    role: str
    employee_id: Optional[str] = None
    hospital_id: Optional[str] = None
    department_id: Optional[str] = None


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    is_active: Optional[bool] = None
    department_id: Optional[str] = None


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    employee_id: Optional[str]
    hospital_id: Optional[str]
    is_active: bool
    is_verified: bool

    class Config:
        from_attributes = True
