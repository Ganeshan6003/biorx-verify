"""
Database type compatibility helpers.

Provides UUID and other types that work with both PostgreSQL and SQLite.
"""

import uuid
from sqlalchemy import String, TypeDecorator, CHAR
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from app.core.config import get_settings


class UUIDType(TypeDecorator):
    """
    Platform-independent UUID type.
    - PostgreSQL: native UUID
    - SQLite: CHAR(36) string
    """
    impl = CHAR(36)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, uuid.UUID):
            return str(value)
        return str(uuid.UUID(str(value)))

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return uuid.UUID(str(value))


def get_uuid_type():
    """Return the appropriate UUID type for the current database."""
    settings = get_settings()
    if settings.DATABASE_URL.startswith("sqlite"):
        return UUIDType
    return PG_UUID(as_uuid=True)
