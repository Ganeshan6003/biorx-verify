"""
DEMO / DEVELOPMENT ONLY — Mock Face Recognition Provider

Uses a stable hash of the image bytes to generate a deterministic embedding.
Same image = same embedding = cosine similarity 1.0 (match).
Different image = different embedding = no match.

No OpenCV required — works on any platform including Render free tier.
"""

import hashlib
import logging
from typing import Optional

import numpy as np

from app.biometric.interface import EmbeddingResult, FaceRecognitionProvider, MatchResult
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_DEMO_DIM = 128


def _image_seed(image_bytes: bytes) -> int:
    """
    Derive a stable integer seed from image bytes.
    Uses a coarse downsampled version for stability across minor JPEG re-encodings.
    """
    try:
        from PIL import Image
        import io

        img = Image.open(io.BytesIO(image_bytes)).convert("L")
        # Resize to tiny 16x16 patch — stable across minor compression changes
        small = img.resize((16, 16), Image.LANCZOS)
        # Quantise to 8 grey levels
        arr = np.array(small, dtype=np.uint8)
        quantised = (arr // 32).astype(np.uint8)
        digest = hashlib.md5(quantised.tobytes()).hexdigest()
        return int(digest[:8], 16)
    except Exception as e:
        logger.debug(f"[DEMO] PIL seed fallback: {e}")
        digest = hashlib.md5(image_bytes[:4096]).hexdigest()
        return int(digest[:8], 16)


def _make_unit_embedding(seed: int) -> list[float]:
    rng = np.random.default_rng(seed=seed)
    vec = rng.standard_normal(_DEMO_DIM).astype(np.float32)
    norm = np.linalg.norm(vec)
    if norm == 0:
        vec[0] = 1.0
        norm = 1.0
    return (vec / norm).tolist()


class MockFaceRecognitionProvider(FaceRecognitionProvider):
    """
    DEMO provider using PIL for stable face-region hash.
    Same person (same face content) → same seed → same embedding → match.
    """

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
            warnings=["[DEMO DATA] Simulated biometric — not for clinical use."],
        )

    async def compare_embeddings(
        self, probe: list[float], reference: list[float], threshold: float
    ) -> MatchResult:
        a = np.array(probe, dtype=np.float32)
        b = np.array(reference, dtype=np.float32)
        na, nb = float(np.linalg.norm(a)), float(np.linalg.norm(b))
        if na == 0 or nb == 0:
            return MatchResult(matched=False, similarity_score=0.0, patient_id=None,
                               confidence_level="none", requires_review=True,
                               warnings=["Zero-norm embedding."])
        score = float(np.clip(np.dot(a / na, b / nb), -1.0, 1.0))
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
