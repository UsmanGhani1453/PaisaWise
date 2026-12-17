from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import MONTH_PATTERN


class BudgetCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    month: str = Field(pattern=MONTH_PATTERN)
    category: str = Field(min_length=1, max_length=100)
    limit_amount: Decimal = Field(gt=0, decimal_places=2)


class BudgetUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    category: str | None = Field(default=None, min_length=1, max_length=100)
    limit_amount: Decimal | None = Field(default=None, gt=0, decimal_places=2)


class BudgetResponse(BaseModel):
    id: str
    month: str
    category: str
    limit_amount: str
    currency: str
    spent_amount: str
    remaining_amount: str
    percent_used: str
    alert_status: str


class GoalCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=100)
    target_amount: Decimal = Field(gt=0, decimal_places=2)
    saved_amount: Decimal = Field(default=Decimal(0), ge=0, decimal_places=2)
    target_date: date | None = None


class GoalUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=1, max_length=100)
    target_amount: Decimal | None = Field(default=None, gt=0, decimal_places=2)
    saved_amount: Decimal | None = Field(default=None, ge=0, decimal_places=2)
    target_date: date | None = None


class GoalResponse(BaseModel):
    id: str
    name: str
    target_amount: str
    saved_amount: str
    remaining_amount: str
    currency: str
    percent_complete: str
    target_date: date | None
