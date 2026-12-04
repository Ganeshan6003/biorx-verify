"""Async SQLAlchemy engine, session factory, and base model.
Supports PostgreSQL (asyncpg) and SQLite (aiosqlite).
"""

import os
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import DateTime, func
from typing import AsyncGenerator
from datetime import datetime

from app.core.config import get_settings

settings = get_settings()


def _get_db_url() -> str:
    """
    Normalize DATABASE_URL for async drivers.
    Render provides postgres:// — convert to postgresql+asyncpg://
    SQLite stays as-is.
    """
    url = settings.DATABASE_URL
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgresql://") and "+asyncpg" not in url:
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url


def _is_sqlite() -> bool:
    return _get_db_url().startswith("sqlite")


_db_url = _get_db_url()
connect_args = {"check_same_thread": False} if _is_sqlite() else {}
engine_kwargs: dict = {
    "echo": settings.DEBUG,
    "connect_args": connect_args,
}
if not _is_sqlite():
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_size"] = 5
    engine_kwargs["max_overflow"] = 10

engine = create_async_engine(_db_url, **engine_kwargs)

# Enable FK constraints for SQLite
if _is_sqlite():
    from sqlalchemy import event as sa_event
    @sa_event.listens_for(engine.sync_engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)


class Base(DeclarativeBase):
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def create_all_tables():
    """Create all tables — used for both SQLite dev and PostgreSQL prod."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
