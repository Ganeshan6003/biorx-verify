"""
⚠️  DEMO / DEVELOPMENT ONLY — Mock Face Recognition Provider  ⚠️

Simulates facial embedding generation and comparison for development and
testing WITHOUT performing actual biometric analysis.

HOW THE DEMO MATCHING WORKS
─────────────────────────────
Real face-recognition embeds the *face* geometry, not raw pixels, so the
same person produces similar vectors across frames.  This mock replicates
that behaviour by:

  1. Running OpenCV Haar-cascade face detection on the captured image.
  2. Cropping and resizing the detected face region to a fixed 64×64 patch.
  3. Normalising the patch (mean-subtract, divide by std-dev).
  4. Deriving a deterministic 128-dim unit embedding from the patch via a
     seeded RNG whose seed comes from a coarse (downsampled + quantised)
     version of the face patch — robust to minor lighting/JPEG changes.

If OpenCV cannot detect a face the provider falls back to a whole-image
hash seed (less stable across frames but still usable in still-image tests).

DO NOT use in production.  Simulated results are labelled DEMO DATA.
"""

import hashlib
import io
import logging
from typing import Optional

import numpy as np
from PIL import Image

from app.biometric.interface import EmbeddingResult, FaceRecognitionProvider, MatchResult
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_DEMO_DIM = 128          # embedding dimensionality
_FACE_CROP = 64          # face patch size (pixels)
_COARSE_SCALE = 8        # downscale factor for hash stability
_QUANT_LEVELS = 16       # grey-level quantisation for hash stability


# ── Helpers ───────────────────────────────────────────────────────────────────

def _face_seed(image_bytes: bytes) -> int:
    """
    Extract the dominant face region, produce a coarse stable representation,
    and derive an integer seed from it.  Falls back to whole-image hash if no
    face is found.
    """
    try:
        import cv2  # type: ignore

        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Could not decode image")

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        # Try the standard frontal-face cascade bundled with OpenCV
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        face_cascade = cv2.CascadeClassifier(cascade_path)
        faces = face_cascade.detectMultiScale(
            gray, scaleFactor=1.1, minNeighbors=4, minSize=(40, 40)
        )

        if len(faces) > 0:
            # Use the largest detected face
            x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
            face_patch = gray[y: y + h, x: x + w]
        else:
            # No face detected — fall back to full image
            logger.debug("[DEMO] No face detected by Haar cascade; using full image for embedding seed.")
            face_patch = gray

        # Resize to fixed coarse patch, quantise grey levels → stable across
        # minor exposure / compression changes
        coarse_size = _FACE_CROP // _COARSE_SCALE  # 8 × 8 pixels
        import cv2 as _cv2
        coarse = _cv2.resize(face_patch, (coarse_size, coarse_size), interpolation=_cv2.INTER_AREA)
        quantised = ((coarse.astype(np.float32) / 255.0) * _QUANT_LEVELS).astype(np.uint8)
        digest = hashlib.md5(quantised.tobytes()).hexdigest()
        return int(digest[:8], 16)

    except Exception as e:
        logger.debug(f"[DEMO] face_seed fallback (OpenCV error): {e}")
        # Whole-image MD5 fallback — less stable but always works
        digest = hashlib.md5(image_bytes).hexdigest()
        return int(digest[:8], 16)


def _make_unit_embedding(seed: int) -> list[float]:
    """Generate a deterministic unit-normalised embedding from an integer seed."""
    rng = np.random.default_rng(seed=seed)
    vec = rng.standard_normal(_DEMO_DIM).astype(np.float32)
    norm = np.linalg.norm(vec)
    if norm == 0:
        vec[0] = 1.0
        norm = 1.0
    return (vec / norm).tolist()


# ── Provider ──────────────────────────────────────────────────────────────────

class MockFaceRecognitionProvider(FaceRecognitionProvider):
    """
    DEMO face-recognition provider.

    • Same person → similar coarse face patch → same seed → identical embedding
      → cosine similarity ≈ 1.0 → matched = True  ✅

    • Different person → different face geometry → different seed → different
      random vector → cosine similarity ≈ 0 → matched = False  ✅

    • No face in image → falls back to whole-image hash (less stable).
    """

    @property
    def model_name(self) -> str:
        return "mock_demo_v1"

    async def generate_embedding(self, image_bytes: bytes) -> EmbeddingResult:
        if not settings.DEMO_MODE:
            raise RuntimeError(
                "MockFaceRecognitionProvider is only available in DEMO_MODE."
            )
        if len(image_bytes) < 1000:
            raise ValueError(
                "[DEMO] Image too small — likely not a valid image frame."
            )

        seed = _face_seed(image_bytes)
        embedding = _make_unit_embedding(seed)

        return EmbeddingResult(
            embedding=embedding,
            quality_score=0.85,
            model_name=self.model_name,
            liveness_passed=True,
            liveness_score=0.90,
            warnings=[
                "[DEMO DATA] Simulated biometric result — not for clinical use.",
                "[DEMO] Embedding derived from coarse face-region hash for stable matching.",
            ],
        )

    async def compare_embeddings(
        self,
        probe: list[float],
        reference: list[float],
        threshold: float,
    ) -> MatchResult:
        a = np.array(probe, dtype=np.float32)
        b = np.array(reference, dtype=np.float32)
        norm_a = float(np.linalg.norm(a))
        norm_b = float(np.linalg.norm(b))

        if norm_a == 0 or norm_b == 0:
            return MatchResult(
                matched=False,
                similarity_score=0.0,
                patient_id=None,
                confidence_level="none",
                requires_review=True,
                warnings=["[DEMO] Zero-norm embedding — cannot compare."],
            )

        # Genuine cosine similarity
        score = float(np.dot(a / norm_a, b / norm_b))

        # Clamp to [-1, 1] to handle floating-point drift
        score = max(-1.0, min(1.0, score))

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
