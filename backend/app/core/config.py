from decimal import Decimal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEVELOPMENT_JWT_SECRET = "paisawise-development-secret-change-in-production-2026-7f4d8c"
_INSECURE_JWT_SECRETS = {
    _DEVELOPMENT_JWT_SECRET,
    "replace-with-a-secure-random-secret",
}


class Settings(BaseSettings):
    app_name: str = "PaisaWise"
    environment: str = "development"
    mongodb_uri: str = "mongodb://localhost:27018"
    database_name: str = "paisawise"
    allow_in_memory_fallback: bool = False
    jwt_secret_key: str = _DEVELOPMENT_JWT_SECRET
    access_token_expire_minutes: int = 30
    cors_allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    usd_to_pkr_rate: Decimal = Decimal(280)
    ai_base_url: str = "http://localhost:11434/v1"
    ai_model: str = "qwen2.5:3b"
    ai_api_key: str | None = None
    ai_timeout_seconds: float = 45
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str = "noreply@paisawise.example"
    smtp_from_name: str = "PaisaWise"
    smtp_use_starttls: bool = True
    smtp_use_ssl: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def is_production(self) -> bool:
        return self.environment.lower() in {"production", "prod"}

    @property
    def allowed_origins(self) -> list[str]:
        return [item.strip() for item in self.cors_allowed_origins.split(",") if item.strip()]

    @model_validator(mode="after")
    def validate_runtime_configuration(self):
        if self.is_production and (
            self.jwt_secret_key in _INSECURE_JWT_SECRETS or len(self.jwt_secret_key) < 32
        ):
            raise ValueError(
                "JWT_SECRET_KEY must be a unique secret of at least 32 characters in production"
            )
        if self.usd_to_pkr_rate <= 0:
            raise ValueError("USD_TO_PKR_RATE must be greater than zero")
        if self.ai_timeout_seconds <= 0:
            raise ValueError("AI_TIMEOUT_SECONDS must be greater than zero")
        return self


settings = Settings()
