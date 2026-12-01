from datetime import date
from decimal import Decimal

from pydantic import BaseModel, Field


class BudgetCreate(BaseModel):
    month: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    category: str = Field(min_length=1, max_length=100)
    limit_amount: Decimal = Field(gt=0, decimal_places=2)


class BudgetUpdate(BaseModel):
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
    name: str = Field(min_length=1, max_length=100)
    target_amount: Decimal = Field(gt=0, decimal_places=2)
    saved_amount: Decimal = Field(default=Decimal("0"), ge=0, decimal_places=2)
    target_date: date | None = None


class GoalUpdate(BaseModel):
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
