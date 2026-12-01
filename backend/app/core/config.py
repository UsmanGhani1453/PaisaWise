from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "PaisaWise"
    environment: str = "development"
    mongodb_uri: str = "mongodb://localhost:27018"
    database_name: str = "paisawise"
    allow_in_memory_fallback: bool = False
    jwt_secret_key: str = "paisawise-development-secret-change-in-production-2026-7f4d8c"
    access_token_expire_minutes: int = 30
    frontend_origin: str = "http://localhost:5173"
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str = "noreply@paisawise.example"
    smtp_from_name: str = "PaisaWise"
    smtp_use_starttls: bool = True
    smtp_use_ssl: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
