"""
DEMO / DEVELOPMENT ONLY — Mock Face Recognition Provider
Maximum compatibility — no external dependencies beyond stdlib.
"""

import hashlib
import logging
import math
import random

from app.biometric.interface import EmbeddingResult, FaceRecognitionProvider, MatchResult
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_DEMO_DIM = 128


def _image_seed(image_bytes: bytes) -> int:
    """
    Derive a stable seed from image bytes.
    Strategy: sample pixels at fixed positions spread across the image,
    quantise heavily, and hash. No PIL resize needed.
    """
    try:
        from PIL import Image
        import io

        img = Image.open(io.BytesIO(image_bytes)).convert("L")
        w, h = img.size

        # Sample 64 pixels at fixed grid positions across the image
        # This is very stable — same face = similar brightness at same spots
        samples = []
        for gy in range(8):
            for gx in range(8):
                px = int(w * (gx + 0.5) / 8)
                py = int(h * (gy + 0.5) / 8)
                px = max(0, min(w - 1, px))
                py = max(0, min(h - 1, py))
                pixel = img.getpixel((px, py))
                # 4-level quantisation
                samples.append(min(3, pixel // 64))

        quantised = bytes(samples)
        return int(hashlib.md5(quantised).hexdigest()[:8], 16)

    except Exception as e:
        logger.debug(f"[DEMO] _image_seed fallback: {e}")
        # Fallback: sample bytes at fixed positions
        length = len(image_bytes)
        if length < 64:
            return int(hashlib.md5(image_bytes).hexdigest()[:8], 16)
        step = length // 64
        samples = bytes([image_bytes[i * step] // 64 for i in range(64)])
        return int(hashlib.md5(samples).hexdigest()[:8], 16)


def _make_unit_embedding(seed: int) -> list[float]:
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
