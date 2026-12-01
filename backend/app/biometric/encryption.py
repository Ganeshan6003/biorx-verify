"""
Encrypt and decrypt biometric embeddings using Fernet symmetric encryption.

Key source priority:
  1. BIOMETRIC_ENCRYPTION_KEY env var (production — use a real managed key).
  2. Auto-generated per-process key (development fallback — stored in a local
     file so it persists across uvicorn reloads in --reload mode).

In production ALWAYS set BIOMETRIC_ENCRYPTION_KEY to a base64-encoded
Fernet key and rotate it properly.
"""

import json
import os
import pathlib

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import get_settings

# Path to the dev fallback key file (only used when env var is absent)
_DEV_KEY_FILE = pathlib.Path(__file__).parent.parent.parent / ".dev_biometric_key"

# Module-level cached Fernet instance — created once per process
_fernet_instance: Fernet | None = None


def _get_fernet() -> Fernet:
    """
    Return a stable Fernet instance for this process.

    - Production: reads BIOMETRIC_ENCRYPTION_KEY from environment.
    - Development (DEMO_MODE): reads/creates a persistent key file so the
      key survives uvicorn --reload cycles and allows decrypt after enroll.
    """
    global _fernet_instance
    if _fernet_instance is not None:
        return _fernet_instance

    settings = get_settings()
    raw_key = settings.BIOMETRIC_ENCRYPTION_KEY.strip()

    if raw_key:
        # Use configured key
        key = raw_key.encode() if isinstance(raw_key, str) else raw_key
    elif settings.DEMO_MODE:
        # Dev fallback: read from file, or generate + write once
        if _DEV_KEY_FILE.exists():
            key = _DEV_KEY_FILE.read_bytes().strip()
        else:
            key = Fernet.generate_key()
            _DEV_KEY_FILE.write_bytes(key)
            _DEV_KEY_FILE.chmod(0o600)  # owner-read only on Unix
    else:
        raise RuntimeError(
            "BIOMETRIC_ENCRYPTION_KEY must be set in production (DEMO_MODE=false)."
        )

    _fernet_instance = Fernet(key)
    return _fernet_instance


def reset_fernet_cache() -> None:
    """Force re-read of the encryption key (useful in tests)."""
    global _fernet_instance
    _fernet_instance = None


def encrypt_embedding(embedding: list[float]) -> bytes:
    """Serialize and encrypt a float embedding vector."""
    f = _get_fernet()
    payload = json.dumps(embedding).encode()
    return f.encrypt(payload)


def decrypt_embedding(ciphertext: bytes) -> list[float]:
    """Decrypt and deserialize a float embedding vector."""
    f = _get_fernet()
    try:
        payload = f.decrypt(ciphertext)
    except InvalidToken as e:
        raise ValueError(
            "Failed to decrypt biometric template — invalid key or corrupted data. "
            "If the app was restarted without a configured BIOMETRIC_ENCRYPTION_KEY, "
            "re-enroll the patient's biometric."
        ) from e
    return json.loads(payload.decode())
