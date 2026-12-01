from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    base_currency: Literal["PKR", "USD"] = "PKR"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: EmailStr
    base_currency: Literal["PKR", "USD"]
    preferred_currencies: list[Literal["PKR", "USD"]]
    created_at: datetime


class RegistrationResponse(UserResponse):
    welcome_email_sent: bool


class ProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    base_currency: Literal["PKR", "USD"] | None = None
    preferred_currencies: list[Literal["PKR", "USD"]] | None = None
