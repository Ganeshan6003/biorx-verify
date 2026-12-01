"""
Encrypt and decrypt biometric embeddings using Fernet symmetric encryption.
"""

import json
import pathlib

from cryptography.fernet import Fernet, InvalidToken
from app.core.config import get_settings

_DEV_KEY_FILE = pathlib.Path(__file__).parent.parent.parent / ".dev_biometric_key"
_fernet_instance: Fernet | None = None


def _get_fernet() -> Fernet:
    global _fernet_instance
    if _fernet_instance is not None:
        return _fernet_instance

    settings = get_settings()
    raw_key = settings.BIOMETRIC_ENCRYPTION_KEY.strip()

    if raw_key:
        key = raw_key.encode() if isinstance(raw_key, str) else raw_key
    else:
        # Demo/dev fallback — persist key to file so enroll/verify work across reloads
        if _DEV_KEY_FILE.exists():
            key = _DEV_KEY_FILE.read_bytes().strip()
        else:
            key = Fernet.generate_key()
            try:
                _DEV_KEY_FILE.write_bytes(key)
            except Exception:
                pass  # read-only filesystem on Render — key is per-process only

    _fernet_instance = Fernet(key)
    return _fernet_instance


def reset_fernet_cache() -> None:
    global _fernet_instance
    _fernet_instance = None


def encrypt_embedding(embedding: list[float]) -> bytes:
    return _get_fernet().encrypt(json.dumps(embedding).encode())


def decrypt_embedding(ciphertext: bytes) -> list[float]:
    try:
        payload = _get_fernet().decrypt(ciphertext)
    except InvalidToken as e:
        raise ValueError("Failed to decrypt biometric template — re-enroll the patient.") from e
    return json.loads(payload.decode())
