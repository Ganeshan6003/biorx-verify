"""Factory: select the face-recognition provider based on configuration."""

from functools import lru_cache

from app.biometric.interface import FaceRecognitionProvider
from app.core.config import get_settings

settings = get_settings()


@lru_cache
def get_face_provider() -> FaceRecognitionProvider:
    if settings.DEMO_MODE:
        from app.biometric.mock_provider import MockFaceRecognitionProvider
        return MockFaceRecognitionProvider()
    from app.biometric.deepface_provider import DeepFaceProvider
    return DeepFaceProvider()
