from typing import Optional
from langchain_mistralai import ChatMistralAI
from app.core.config import get_settings
from app.core.exceptions import AppException


class MistralLLMService:
    """Wrapper around LangChain's ChatMistralAI client."""

    def __init__(self) -> None:
        self._client: Optional[ChatMistralAI] = None

    def is_configured(self) -> bool:
        return get_settings().mistral_configured

    def get_client(self) -> ChatMistralAI:
        settings = get_settings()
        if not settings.mistral_configured:
            raise AppException(
                message="MISTRAL_API_KEY is not configured in ai-service/.env",
                status_code=503,
                code="MISTRAL_NOT_CONFIGURED",
            )

        if self._client is None:
            self._client = ChatMistralAI(
                model=settings.MISTRAL_MODEL,
                temperature=settings.MISTRAL_TEMPERATURE,
                api_key=settings.MISTRAL_API_KEY,
            )
        return self._client


llm_service = MistralLLMService()
