import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_production_rejects_the_development_jwt_secret():
    with pytest.raises(ValidationError):
        Settings(environment="production")


def test_production_rejects_the_example_placeholder_secret():
    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            jwt_secret_key="replace-with-a-secure-random-secret",
        )


def test_production_accepts_a_unique_long_jwt_secret():
    settings = Settings(
        environment="production",
        jwt_secret_key="replace-this-with-a-unique-production-secret-value",
    )
    assert settings.environment == "production"


def test_cors_origins_are_parsed_from_comma_separated_configuration():
    settings = Settings(
        cors_allowed_origins="https://app.example.com, https://admin.example.com "
    )
    assert settings.allowed_origins == [
        "https://app.example.com",
        "https://admin.example.com",
    ]
