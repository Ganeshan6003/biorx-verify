"""Async SQLAlchemy engine, session factory, and base model.

Supports both PostgreSQL (asyncpg) and SQLite (aiosqlite) based on DATABASE_URL.
"""

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import DateTime, func, event
from sqlalchemy.engine import Engine
from typing import AsyncGenerator
from datetime import datetime

from app.core.config import get_settings

settings = get_settings()

# SQLite needs foreign keys enabled per-connection
def _is_sqlite() -> bool:
    return settings.DATABASE_URL.startswith("sqlite")

connect_args = {"check_same_thread": False} if _is_sqlite() else {}
engine_kwargs = {
    "echo": settings.DEBUG,
    "connect_args": connect_args,
}
# Connection pooling params only for non-SQLite
if not _is_sqlite():
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_size"] = 10
    engine_kwargs["max_overflow"] = 20

engine = create_async_engine(settings.DATABASE_URL, **engine_kwargs)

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
    """Shared declarative base with automatic timestamp columns."""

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
    """Create all tables (used for SQLite dev mode instead of Alembic)."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
