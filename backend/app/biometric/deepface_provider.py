"""
DeepFace facial-recognition provider.

Requires: pip install deepface opencv-python-headless
Only activated when DEMO_MODE=false.
"""

import io
from typing import Optional

import numpy as np
from PIL import Image

from app.biometric.interface import EmbeddingResult, FaceRecognitionProvider, MatchResult
from app.core.config import get_settings

settings = get_settings()


class DeepFaceProvider(FaceRecognitionProvider):
    """
    Production-oriented provider backed by DeepFace + VGG-Face.

    Replace the model_name and detector_backend to swap to a different
    DeepFace-supported model (e.g. "Facenet512", "ArcFace") without
    changing any other code.
    """

    _MODEL = "VGG-Face"
    _DETECTOR = "retinaface"

    @property
    def model_name(self) -> str:
        return f"deepface_{self._MODEL.lower()}"

    async def generate_embedding(self, image_bytes: bytes) -> EmbeddingResult:
        try:
            from deepface import DeepFace  # type: ignore
            import cv2

            # Decode image
            nparr = np.frombuffer(image_bytes, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is None:
                raise ValueError("Could not decode image bytes.")

            result = DeepFace.represent(
                img_path=img,
                model_name=self._MODEL,
                detector_backend=self._DETECTOR,
                enforce_detection=True,
                align=True,
            )
            if not result:
                raise ValueError("No face detected in image.")

            embedding = result[0]["embedding"]
            # Normalise
            vec = np.array(embedding, dtype=np.float32)
            norm = np.linalg.norm(vec)
            if norm == 0:
                raise ValueError("Zero-norm embedding generated.")
            vec = vec / norm

            return EmbeddingResult(
                embedding=vec.tolist(),
                quality_score=1.0,  # DeepFace does not return a quality score; extend as needed
                model_name=self.model_name,
                liveness_passed=True,  # Integrate a separate liveness module for production
                liveness_score=None,
                warnings=[
                    "Liveness check not implemented — integrate a dedicated PAD module before production use."
                ],
            )
        except ImportError:
            raise RuntimeError(
                "DeepFace is not installed. Add it to requirements.txt or use DEMO_MODE."
            )

    async def compare_embeddings(
        self,
        probe: list[float],
        reference: list[float],
        threshold: float,
    ) -> MatchResult:
        a = np.array(probe, dtype=np.float32)
        b = np.array(reference, dtype=np.float32)
        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)
        if norm_a == 0 or norm_b == 0:
            return MatchResult(
                matched=False,
                similarity_score=0.0,
                patient_id=None,
                confidence_level="none",
                requires_review=True,
                warnings=["Zero-norm embedding — cannot compare."],
            )
        score = float(np.dot(a / norm_a, b / norm_b))
        matched = score >= threshold
        confidence_level = (
            "high" if score >= 0.95
            else "medium" if score >= threshold
            else "low" if score >= threshold - 0.05
            else "none"
        )
        return MatchResult(
            matched=matched,
            similarity_score=score,
            patient_id=None,
            confidence_level=confidence_level,
            requires_review=not matched or confidence_level == "medium",
        )
