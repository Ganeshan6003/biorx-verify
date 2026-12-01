"""User management endpoints."""

import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserOut, UserUpdate
from app.security.passwords import hash_password
from app.security.dependencies import get_current_user, require_admin
from app.audit.logger import audit

router = APIRouter()


@router.post("", response_model=UserOut, status_code=201)
async def create_user(
    body: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    # Check email uniqueness
    existing = await db.execute(select(User).where(User.email == body.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Email already registered.")

    user = User(
        id=uuid.uuid4(),
        email=body.email,
        hashed_password=hash_password(body.password),
        full_name=body.full_name,
        role=UserRole(body.role),
        employee_id=body.employee_id,
        hospital_id=uuid.UUID(body.hospital_id) if body.hospital_id else None,
        department_id=uuid.UUID(body.department_id) if body.department_id else None,
        is_active=True,
        is_verified=False,
    )
    db.add(user)
    await audit(
        db,
        action="user.created",
        outcome="success",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        hospital_id=body.hospital_id,
    )
    await db.commit()
    await db.refresh(user)
    return _user_to_out(user)


@router.get("", response_model=List[UserOut])
async def list_users(
    role: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    query = select(User).where(User.deleted_at == None)
    if current_user.hospital_id:
        query = query.where(User.hospital_id == current_user.hospital_id)
    if role:
        query = query.where(User.role == role)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return [_user_to_out(u) for u in result.scalars().all()]


@router.put("/{user_id}", response_model=UserOut)
async def update_user(
    user_id: str,
    body: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(user, field, value)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return _user_to_out(user)


def _user_to_out(u: User) -> UserOut:
    return UserOut(
        id=str(u.id),
        email=u.email,
        full_name=u.full_name,
        role=u.role.value,
        employee_id=u.employee_id,
        hospital_id=str(u.hospital_id) if u.hospital_id else None,
        is_active=u.is_active,
        is_verified=u.is_verified,
    )
