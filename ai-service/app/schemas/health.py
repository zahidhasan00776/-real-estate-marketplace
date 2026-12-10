from pydantic import BaseModel


class ServiceCapabilities(BaseModel):
    llm_provider: str
    llm_model: str
    mistral_configured: bool
    embedding_model: str
    embedding_loaded: bool
    ml_packages_ready: bool


class HealthStatusData(BaseModel):
    service: str
    status: str
    version: str
    environment: str
    capabilities: ServiceCapabilities
