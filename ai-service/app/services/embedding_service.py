from typing import Optional
from threading import Lock
from sentence_transformers import SentenceTransformer
from app.core.config import get_settings


class EmbeddingService:
    """Lazy-loading wrapper for Sentence Transformers (all-MiniLM-L6-v2)."""

    def __init__(self) -> None:
        self._model: Optional[SentenceTransformer] = None
        self._load_lock = Lock()

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    def get_model(self) -> SentenceTransformer:
        if self._model is None:
            with self._load_lock:
                if self._model is None:
                    settings = get_settings()
                    self._model = SentenceTransformer(settings.EMBEDDING_MODEL_NAME)
        return self._model

    def encode(self, texts: list[str]) -> list[list[float]]:
        model = self.get_model()
        vectors = model.encode(texts, normalize_embeddings=True)
        return vectors.tolist()


embedding_service = EmbeddingService()
