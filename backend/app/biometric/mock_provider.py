"""
DEMO / DEVELOPMENT ONLY — Mock Face Recognition Provider
No OpenCV required. Uses PIL + pure-Python math only.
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
    """Coarse stable seed from image bytes using PIL downscaling."""
    try:
        from PIL import Image
        import io
        img = Image.open(io.BytesIO(image_bytes)).convert("L")
        small = img.resize((16, 16))
        pixels = list(small.getdata())
        quantised = bytes([p // 32 for p in pixels])
        return int(hashlib.md5(quantised).hexdigest()[:8], 16)
    except Exception:
        return int(hashlib.md5(image_bytes[:4096]).hexdigest()[:8], 16)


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
        return EmbeddingResult(
            embedding=_make_unit_embedding(seed),
            quality_score=0.85,
            model_name=self.model_name,
            liveness_passed=True,
            liveness_score=0.90,
            warnings=["[DEMO DATA] Simulated biometric — not for clinical use."],
        )

    async def compare_embeddings(
        self, probe: list[float], reference: list[float], threshold: float
    ) -> MatchResult:
        score = _cosine(probe, reference)
        matched = score >= threshold
        confidence_level = (
            "high" if score >= 0.95 else
            "medium" if score >= threshold else
            "low" if score >= threshold - 0.10 else "none"
        )
        return MatchResult(
            matched=matched, similarity_score=score, patient_id=None,
            confidence_level=confidence_level,
            requires_review=(not matched) or confidence_level in ("medium", "low"),
            warnings=["[DEMO DATA] Simulated similarity — not for clinical use."],
        )
