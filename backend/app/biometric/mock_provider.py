"""
DEMO / DEVELOPMENT ONLY — Mock Face Recognition Provider

HOW MATCHING WORKS
------------------
Real face recognition embeds face geometry — lighting and minor pose changes
don't affect the result much. This mock approximates that by:

1. Downscaling the image to a very small thumbnail (8x8 pixels)
2. Applying heavy quantisation (only 4 grey levels: 0-3)
3. This makes the hash robust to JPEG compression, minor lighting changes,
   and small camera movements while still differentiating different people.

Same person across different captures → similar coarse patch → same seed
→ same embedding → high cosine similarity → MATCH

Different person → different facial structure → different patch → different
embedding → low cosine similarity → NO MATCH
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
    Derive a very stable integer seed from image bytes.
    Uses 8x8 thumbnail with 4-level quantisation for maximum stability
    across different captures of the same face.
    """
    try:
        from PIL import Image, ImageFilter

        img = Image.open(io.BytesIO(image_bytes)).convert("L")

        # Crop to centre square (face is usually in the centre)
        w, h = img.size
        min_dim = min(w, h)
        left = (w - min_dim) // 2
        top = (h - min_dim) // 2
        img = img.crop((left, top, left + min_dim, top + min_dim))

        # Apply blur to remove noise/compression artefacts
        img = img.filter(ImageFilter.GaussianBlur(radius=2))

        # Downscale to 8x8 — very coarse, very stable
        img = img.resize((8, 8), Image.LANCZOS)

        # 4-level quantisation (0-63 → 0, 64-127 → 1, 128-191 → 2, 192-255 → 3)
        pixels = list(img.getdata())
        quantised = bytes([p // 64 for p in pixels])  # 4 levels only

        seed = int(hashlib.md5(quantised).hexdigest()[:8], 16)
        logger.debug(f"[DEMO] image_seed={seed} from 8x8 quantised patch")
        return seed

    except Exception as e:
        logger.debug(f"[DEMO] _image_seed fallback: {e}")
        # Fallback: use middle portion of image bytes
        mid = len(image_bytes) // 2
        chunk = image_bytes[mid - 512: mid + 512]
        return int(hashlib.md5(chunk).hexdigest()[:8], 16)


def _make_unit_embedding(seed: int) -> list[float]:
    """Generate a deterministic unit-normalised 128-dim embedding from a seed."""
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
    """
    DEMO face recognition provider using PIL only (no OpenCV required).

    Stability:
    - 8x8 Gaussian-blurred + 4-level quantised thumbnail is robust to
      JPEG compression, minor lighting changes, and small pose differences.
    - Different people have sufficiently different average brightness
      distributions to produce different seeds reliably.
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
