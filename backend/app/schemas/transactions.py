from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class TransactionCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    type: Literal["income", "expense"]
    description: str = Field(min_length=1, max_length=200)
    amount: Decimal = Field(gt=0, decimal_places=2)
    currency: Literal["PKR", "USD"]
    category: str = Field(min_length=1, max_length=100)
    transaction_date: date


class TransactionUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    type: Literal["income", "expense"] | None = None
    description: str | None = Field(default=None, min_length=1, max_length=200)
    amount: Decimal | None = Field(default=None, gt=0, decimal_places=2)
    currency: Literal["PKR", "USD"] | None = None
    category: str | None = Field(default=None, min_length=1, max_length=100)
    transaction_date: date | None = None


class TransactionResponse(BaseModel):
    id: str
    type: Literal["income", "expense"]
    description: str
    amount: str
    currency: Literal["PKR", "USD"]
    base_currency: Literal["PKR", "USD"]
    exchange_rate_to_base: str
    amount_in_base_currency: str
    category: str
    transaction_date: date
    created_at: datetime
