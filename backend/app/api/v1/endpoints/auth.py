"""Authentication endpoints: login, refresh, logout, me."""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.models.user import User, UserRole
from app.models.user import RefreshToken
from app.schemas.auth import LoginRequest, TokenResponse, UserOut, RefreshRequest
from app.security.dependencies import get_current_user
from app.security.jwt import (
    create_access_token,
    create_refresh_token,
    hash_refresh_token,
)
from app.security.passwords import verify_password
from app.audit.logger import audit

settings = get_settings()
router = APIRouter()

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15


@router.post("/login", response_model=TokenResponse)
async def login(
    request: Request,
    body: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    # Find user by email or employee ID
    result = await db.execute(
        select(User).where(
            or_(User.email == body.email_or_id, User.employee_id == body.email_or_id)
        )
    )
    user: User | None = result.scalar_one_or_none()

    ip = request.client.host if request.client else None

    # Account lockout check
    if user and user.locked_until and user.locked_until > datetime.now(timezone.utc):
        await audit(
            db,
            action="auth.login_blocked",
            outcome="failure",
            user_id=str(user.id),
            user_role=user.role.value,
            failure_reason="Account locked",
            ip_address=ip,
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Account temporarily locked. Try again later.",
        )

    if not user or not verify_password(body.password, user.hashed_password):
        if user:
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= MAX_FAILED_ATTEMPTS:
                user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=LOCKOUT_MINUTES)
            db.add(user)
        await audit(
            db,
            action="auth.login_failed",
            outcome="failure",
            failure_reason="Invalid credentials",
            ip_address=ip,
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    if not user.is_active or user.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled.")

    # Reset failed attempts
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login = datetime.now(timezone.utc)
    db.add(user)

    # Create tokens
    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    raw_refresh, hashed_refresh = create_refresh_token()

    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    rt = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hashed_refresh,
        expires_at=expires_at,
        device_info=request.headers.get("user-agent", "")[:500],
    )
    db.add(rt)

    await audit(
        db,
        action="auth.login",
        outcome="success",
        user_id=str(user.id),
        user_role=user.role.value,
        hospital_id=str(user.hospital_id) if user.hospital_id else None,
        ip_address=ip,
    )
    await db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_tokens(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
):
    hashed = hash_refresh_token(body.refresh_token)
    result = await db.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == hashed,
            RefreshToken.revoked == False,
        )
    )
    rt: RefreshToken | None = result.scalar_one_or_none()

    if rt is None or rt.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token.")

    # Rotate: revoke old token
    rt.revoked = True
    db.add(rt)

    # Issue new pair
    user_result = await db.execute(select(User).where(User.id == rt.user_id))
    user: User = user_result.scalar_one()

    new_access = create_access_token({"sub": str(user.id), "role": user.role.value})
    new_raw, new_hashed = create_refresh_token()

    new_rt = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=new_hashed,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(new_rt)
    await db.commit()

    return TokenResponse(
        access_token=new_access,
        refresh_token=new_raw,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/logout", status_code=204)
async def logout(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    hashed = hash_refresh_token(body.refresh_token)
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == hashed)
    )
    rt = result.scalar_one_or_none()
    if rt:
        rt.revoked = True
        db.add(rt)
    await audit(
        db,
        action="auth.logout",
        outcome="success",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
    )
    await db.commit()


@router.get("/me", response_model=UserOut)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserOut(
        id=str(current_user.id),
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role.value,
        employee_id=current_user.employee_id,
        hospital_id=str(current_user.hospital_id) if current_user.hospital_id else None,
        is_active=current_user.is_active,
    )
