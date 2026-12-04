"""
DEMO / DEVELOPMENT ONLY — Mock Face Recognition Provider

Uses PIL to create a very coarse 8x8 thumbnail for a stable hash.
No OpenCV, no GaussianBlur — maximum compatibility.
"""

import hashlib
import logging
import math
import random
import io

from app.biometric.interface import EmbeddingResult, FaceRecognitionProvider, MatchResult
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_DEMO_DIM = 128


def _image_seed(image_bytes: bytes) -> int:
    """
    Derive a stable seed from image bytes using an extremely coarse
    8x8 thumbnail with 4 grey levels. This is robust to JPEG
    compression, minor lighting changes, and small pose differences.
    """
    try:
        from PIL import Image

        # Open as greyscale
        img = Image.open(io.BytesIO(image_bytes)).convert("L")

        # Crop to centre square
        w, h = img.size
        min_dim = min(w, h)
        left = (w - min_dim) // 2
        top = (h - min_dim) // 2
        img = img.crop((left, top, left + min_dim, top + min_dim))

        # Resize to 8x8 using LANCZOS (acts as a blur naturally)
        img = img.resize((8, 8), Image.LANCZOS)

        # Extreme quantisation — only 4 levels (0,1,2,3)
        # This makes the seed identical even if brightness shifts slightly
        pixels = list(img.getdata())
        quantised = bytes([min(3, p // 64) for p in pixels])

        seed = int(hashlib.md5(quantised).hexdigest()[:8], 16)
        return seed

    except Exception as e:
        logger.debug(f"[DEMO] _image_seed fallback: {e}")
        # Last resort: use a fixed offset slice of the image bytes
        # This is less stable but always works
        chunk = image_bytes[len(image_bytes)//4 : len(image_bytes)//4 + 1024]
        return int(hashlib.md5(chunk).hexdigest()[:8], 16)


def _make_unit_embedding(seed: int) -> list[float]:
    """Generate a deterministic unit-normalised 128-dim embedding."""
    rng = random.Random(seed)
    vec = [rng.gauss(0, 1) for _ in range(_DEMO_DIM)]
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1.0
    nb = math.sqrt(sum(x * x for x in b)) or 1.0
    return max(-1.0, min(1.0, dot / (na * nb)))


class MockFaceRecognitionProvider(FaceRecognitionProvider):

    @property
    def model_name(self) -> str:
        return "mock_demo_v1"

    async def generate_embedding(self, image_bytes: bytes) -> EmbeddingResult:
        if not settings.DEMO_MODE:
            raise RuntimeError("MockFaceRecognitionProvider only available in DEMO_MODE.")
        if len(image_bytes) < 1000:
            raise ValueError("[DEMO] Image too small.")

        seed = _image_seed(image_bytes)
        embedding = _make_unit_embedding(seed)

        return EmbeddingResult(
            embedding=embedding,
            quality_score=0.85,
            model_name=self.model_name,
            liveness_passed=True,
            liveness_score=0.90,
            warnings=["[DEMO DATA] Simulated biometric result — not for clinical use."],
        )

    async def compare_embeddings(
        self, probe: list[float], reference: list[float], threshold: float
    ) -> MatchResult:
        score = _cosine(probe, reference)
        matched = score >= threshold
        confidence_level = (
            "high"   if score >= 0.95
            else "medium" if score >= threshold
            else "low"    if score >= threshold - 0.10
            else "none"
        )
        return MatchResult(
            matched=matched,
            similarity_score=score,
            patient_id=None,
            confidence_level=confidence_level,
            requires_review=(not matched) or confidence_level in ("medium", "low"),
            warnings=["[DEMO DATA] Simulated similarity score — not for clinical use."],
        )
