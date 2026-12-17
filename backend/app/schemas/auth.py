from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field, StringConstraints

Currency = Literal["PKR", "USD"]
DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]


class RegisterRequest(BaseModel):
    name: DisplayName
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    base_currency: Currency = "PKR"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    base_currency: Currency
    preferred_currencies: list[Currency]
    created_at: datetime


class RegistrationResponse(UserResponse):
    welcome_email_queued: bool
    welcome_email_sent: bool


class ProfileUpdateRequest(BaseModel):
    name: DisplayName | None = None
    base_currency: Currency | None = None
    preferred_currencies: list[Currency] | None = Field(default=None, min_length=1)
