"""Authentication schemas."""

from pydantic import BaseModel, EmailStr, field_validator
import re


class LoginRequest(BaseModel):
    email_or_id: str
    password: str
    remember_me: bool = False


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds


class RefreshRequest(BaseModel):
    refresh_token: str


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    employee_id: str | None
    hospital_id: str | None
    is_active: bool

    class Config:
        from_attributes = True
