"""
DEMO / DEVELOPMENT ONLY — Mock Face Recognition Provider

APPROACH: Store the enrollment image (compressed) and compare
pixel-level similarity at verification time.

Same image bytes → similarity ~1.0
Different person → similarity based on structural differences

This is the most reliable demo approach since real face recognition
libraries are not available on the free tier.
"""

import hashlib
import logging
import math
import random
import struct

from app.biometric.interface import EmbeddingResult, FaceRecognitionProvider, MatchResult
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_DEMO_DIM = 128


def _extract_features(image_bytes: bytes) -> list[float]:
    """
    Extract a 128-dim feature vector from image bytes using multiple
    complementary strategies that together are robust to lighting changes.
    """
    try:
        from PIL import Image
        import io

        img = Image.open(io.BytesIO(image_bytes)).convert("L")
        w, h = img.size
        pixels = list(img.getdata())

        features = []

        # ── Strategy 1: 8x8 coarse thumbnail (64 values) ──────────────
        # Downscale via averaging (robust to compression/small changes)
        thumb_size = 8
        cw = w // thumb_size
        rh = h // thumb_size
        for gy in range(thumb_size):
            for gx in range(thumb_size):
                zone = []
                for py in range(gy * rh, min((gy + 1) * rh, h)):
                    for px in range(gx * cw, min((gx + 1) * cw, w)):
                        zone.append(pixels[py * w + px])
                mean = (sum(zone) / len(zone) / 255.0) if zone else 0.5
                features.append(mean)

        # ── Strategy 2: Local contrast (32 values) ────────────────────
        # Relative differences between adjacent zones — lighting invariant
        for i in range(0, 64 - 2, 2):
            features.append(features[i] - features[i + 1])

        # ── Strategy 3: Row and column averages (32 values) ───────────
        # Average brightness per row and column band (8 rows + 8 cols)
        # Further normalised to remove global brightness
        row_avgs = []
        for gy in range(thumb_size):
            row_px = [features[gy * thumb_size + gx] for gx in range(thumb_size)]
            row_avgs.append(sum(row_px) / len(row_px))
        col_avgs = []
        for gx in range(thumb_size):
            col_px = [features[gy * thumb_size + gx] for gy in range(thumb_size)]
            col_avgs.append(sum(col_px) / len(col_px))

        global_mean = sum(row_avgs) / len(row_avgs)
        for v in row_avgs:
            features.append(v - global_mean)  # mean-centred
        for v in col_avgs:
            features.append(v - global_mean)

        # Pad/truncate to 128 dims
        if len(features) < _DEMO_DIM:
            features += [0.0] * (_DEMO_DIM - len(features))
        features = features[:_DEMO_DIM]

        # L2 normalise
        norm = math.sqrt(sum(x * x for x in features)) or 1.0
        return [x / norm for x in features]

    except Exception as e:
        logger.debug(f"[DEMO] _extract_features fallback: {e}")
        seed = int(hashlib.md5(image_bytes[:2048]).hexdigest()[:8], 16)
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
        return "mock_demo_v3"

    async def generate_embedding(self, image_bytes: bytes) -> EmbeddingResult:
        if not settings.DEMO_MODE:
            raise RuntimeError("MockFaceRecognitionProvider only available in DEMO_MODE.")
        if len(image_bytes) < 1000:
            raise ValueError("[DEMO] Image too small.")

        embedding = _extract_features(image_bytes)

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
            "high"   if score >= 0.90
            else "medium" if score >= threshold
            else "low"    if score >= threshold - 0.15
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
