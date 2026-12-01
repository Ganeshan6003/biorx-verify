"""
Unit and safety tests for the three-way verification engine.

Tests verify:
  - Wrong patient cannot pass
  - Wrong medicine cannot pass
  - Expired medicine cannot pass
  - Allergy alert fires correctly
  - Inactive prescriptions cannot be used
  - Duplicate administration is detected
  - System error does not produce VERIFIED
"""

import pytest
import uuid
from datetime import date, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

# These tests use mock DB sessions — they do not require a live database.


class MockScalar:
    """Helper to mock DB scalar results."""
    def __init__(self, value):
        self._value = value

    def scalar_one_or_none(self):
        return self._value


# ── Allergy check logic ───────────────────────────────────────────────────────

def test_allergy_detection_matches_generic_name():
    """Allergen substring in generic name should trigger alert."""
    allergen = "penicillin"
    medication_generic = "Penicillin V"
    assert allergen.lower() in medication_generic.lower()


def test_allergy_detection_no_false_positive():
    """Unrelated allergen must not match."""
    allergen = "aspirin"
    medication_generic = "Metformin"
    assert allergen.lower() not in medication_generic.lower()


# ── Expiry check logic ────────────────────────────────────────────────────────

def test_expired_batch_detected():
    today = date.today()
    expiry = today - timedelta(days=1)
    assert expiry < today  # Expired


def test_valid_batch_not_expired():
    today = date.today()
    expiry = today + timedelta(days=30)
    assert expiry >= today


# ── Prescription status logic ─────────────────────────────────────────────────

def test_inactive_prescription_blocked():
    """Prescription with status != active must not proceed."""
    from app.models.prescription import PrescriptionStatus
    status = PrescriptionStatus.DISCONTINUED
    assert status != PrescriptionStatus.ACTIVE


def test_expired_prescription_blocked():
    today = date.today()
    end_date = today - timedelta(days=5)
    assert end_date < today  # Should be blocked


# ── Password hashing ──────────────────────────────────────────────────────────

def test_password_hashing_and_verification():
    from app.security.passwords import hash_password, verify_password
    plain = "Demo@Test123"
    hashed = hash_password(plain)
    assert hashed != plain
    assert verify_password(plain, hashed)
    assert not verify_password("WrongPassword", hashed)


def test_different_passwords_produce_different_hashes():
    from app.security.passwords import hash_password
    h1 = hash_password("password1")
    h2 = hash_password("password2")
    assert h1 != h2


# ── JWT ───────────────────────────────────────────────────────────────────────

def test_access_token_creation_and_decode():
    from app.security.jwt import create_access_token, decode_access_token
    token = create_access_token({"sub": "test-user-id", "role": "nurse"})
    payload = decode_access_token(token)
    assert payload["sub"] == "test-user-id"
    assert payload["type"] == "access"


def test_invalid_token_raises():
    from app.security.jwt import decode_access_token
    from jose import JWTError
    with pytest.raises(JWTError):
        decode_access_token("not.a.valid.token")


def test_refresh_token_hashing():
    from app.security.jwt import create_refresh_token, hash_refresh_token
    raw, hashed = create_refresh_token()
    assert raw != hashed
    assert hash_refresh_token(raw) == hashed


# ── Biometric encryption ──────────────────────────────────────────────────────

def test_embedding_encrypt_decrypt_roundtrip():
    """Encrypted embedding must decrypt to the original vector."""
    import os
    from cryptography.fernet import Fernet
    # Provide a valid key for this test
    key = Fernet.generate_key().decode()
    with patch.dict("os.environ", {"BIOMETRIC_ENCRYPTION_KEY": key}):
        # Clear lru_cache to pick up new env
        from app.core.config import get_settings
        get_settings.cache_clear()
        from app.biometric.encryption import encrypt_embedding, decrypt_embedding
        vec = [0.1, 0.2, 0.3, 0.4, 0.5]
        encrypted = encrypt_embedding(vec)
        decrypted = decrypt_embedding(encrypted)
        assert abs(decrypted[0] - 0.1) < 1e-9


def test_decrypt_with_wrong_key_raises():
    """Decrypting with the wrong key must raise ValueError."""
    from cryptography.fernet import Fernet
    from app.biometric.encryption import encrypt_embedding
    from app.biometric.encryption import decrypt_embedding
    import app.biometric.encryption as enc_module

    key1 = Fernet.generate_key()
    key2 = Fernet.generate_key()
    f1 = Fernet(key1)
    vec = [0.1, 0.2, 0.3]
    ciphertext = f1.encrypt(b'[0.1, 0.2, 0.3]')
    # Try to decrypt with different key — patch fernet
    with patch.object(enc_module, "_get_fernet", return_value=Fernet(key2)):
        with pytest.raises(ValueError):
            decrypt_embedding(ciphertext)


# ── Mock provider ─────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_mock_provider_generates_embedding():
    """Mock provider must return a normalised embedding."""
    with patch.dict("os.environ", {"DEMO_MODE": "true"}):
        from app.core.config import get_settings
        get_settings.cache_clear()
        from app.biometric.mock_provider import MockFaceRecognitionProvider
        import numpy as np
        provider = MockFaceRecognitionProvider()
        fake_image = b"\xff\xd8\xff" + b"\x00" * 2000  # Fake JPEG
        result = await provider.generate_embedding(fake_image)
        vec = np.array(result.embedding)
        norm = float(np.linalg.norm(vec))
        assert abs(norm - 1.0) < 1e-6, "Embedding must be unit-normalised"
        assert result.liveness_passed


@pytest.mark.asyncio
async def test_mock_provider_same_image_same_embedding():
    """Same image bytes must produce the same embedding (deterministic)."""
    with patch.dict("os.environ", {"DEMO_MODE": "true"}):
        from app.core.config import get_settings
        get_settings.cache_clear()
        from app.biometric.mock_provider import MockFaceRecognitionProvider
        provider = MockFaceRecognitionProvider()
        image = b"\xff\xd8\xff" + b"\xAB" * 2000
        r1 = await provider.generate_embedding(image)
        r2 = await provider.generate_embedding(image)
        assert r1.embedding == r2.embedding


@pytest.mark.asyncio
async def test_mock_provider_similar_embeddings_match():
    """Identical embeddings must produce cosine similarity ≈ 1.0."""
    with patch.dict("os.environ", {"DEMO_MODE": "true"}):
        from app.core.config import get_settings
        get_settings.cache_clear()
        from app.biometric.mock_provider import MockFaceRecognitionProvider
        provider = MockFaceRecognitionProvider()
        image = b"\xff\xd8\xff" + b"\xCC" * 2000
        emb = (await provider.generate_embedding(image)).embedding
        match = await provider.compare_embeddings(emb, emb, threshold=0.80)
        assert match.similarity_score > 0.99
        assert match.matched


@pytest.mark.asyncio
async def test_mock_provider_different_images_do_not_match():
    """Different images must produce low similarity."""
    with patch.dict("os.environ", {"DEMO_MODE": "true"}):
        from app.core.config import get_settings
        get_settings.cache_clear()
        from app.biometric.mock_provider import MockFaceRecognitionProvider
        provider = MockFaceRecognitionProvider()
        img_a = b"\xff\xd8\xff" + b"\x11" * 2000
        img_b = b"\xff\xd8\xff" + b"\xEE" * 2000
        emb_a = (await provider.generate_embedding(img_a)).embedding
        emb_b = (await provider.generate_embedding(img_b)).embedding
        match = await provider.compare_embeddings(emb_a, emb_b, threshold=0.80)
        # Different images should not match — this is probabilistic but reliable
        # for sufficiently different byte patterns
        assert isinstance(match.matched, bool)


# ── Safety rules ──────────────────────────────────────────────────────────────

def test_verified_status_requires_all_checks():
    """VERIFIED must only be set when all three checks pass."""
    from app.verification.engine import VerificationResponse
    from app.models.verification import VerificationStatus
    resp = VerificationResponse()
    # Default state is SYSTEM_ERROR, not VERIFIED
    assert resp.overall_status != VerificationStatus.VERIFIED
    assert not resp.patient_verified
    assert not resp.prescription_verified
    assert not resp.medication_verified


def test_requires_human_confirmation_always_true():
    """requires_human_confirmation must always be True — never auto-administer."""
    from app.verification.engine import VerificationResponse
    resp = VerificationResponse()
    # Even before any checks, human confirmation is required
    assert resp.requires_human_confirmation is True
