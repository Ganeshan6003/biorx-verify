"""
Abstract interface for the facial-recognition provider.

Swap providers by implementing this interface and updating the factory
in provider_factory.py without changing any other code.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional


@dataclass
class EmbeddingResult:
    """Result returned by the embedding-generation step."""
    embedding: list[float]          # Raw float vector
    quality_score: float            # 0.0–1.0; higher is better
    model_name: str
    liveness_passed: bool
    liveness_score: Optional[float] = None
    warnings: list[str] = None      # type: ignore[assignment]

    def __post_init__(self) -> None:
        if self.warnings is None:
            self.warnings = []


@dataclass
class MatchResult:
    """Result returned by the similarity-comparison step."""
    matched: bool
    similarity_score: float          # Cosine similarity 0.0–1.0
    patient_id: Optional[str]
    confidence_level: str            # high | medium | low | none
    requires_review: bool
    warnings: list[str] = None       # type: ignore[assignment]

    def __post_init__(self) -> None:
        if self.warnings is None:
            self.warnings = []


class FaceRecognitionProvider(ABC):
    """Base class for all facial-recognition provider implementations."""

    @abstractmethod
    async def generate_embedding(self, image_bytes: bytes) -> EmbeddingResult:
        """
        Accept a JPEG/PNG image and return a facial embedding.
        Raises ValueError for unusable images (no face, low quality, liveness failure).
        """
        ...

    @abstractmethod
    async def compare_embeddings(
        self,
        probe: list[float],
        reference: list[float],
        threshold: float,
    ) -> MatchResult:
        """
        Compare two embeddings using cosine similarity.
        threshold is the configured minimum score to consider a match.
        """
        ...

    @property
    @abstractmethod
    def model_name(self) -> str:
        """Return the provider/model name string."""
        ...
