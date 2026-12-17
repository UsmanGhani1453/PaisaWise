from fastapi import APIRouter, Query

from app.api.v1.auth import CurrentUser
from app.repositories.transactions import list_transactions
from app.schemas.common import MONTH_PATTERN
from app.services.analytics import (
    calculate_category_breakdown,
    calculate_monthly_trends,
    calculate_summary,
    forecast_monthly_spending,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])
analytics_router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/summary")
async def dashboard_summary(
    current_user: CurrentUser,
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
):
    transactions = await list_transactions(current_user["id"])
    return calculate_summary(transactions, current_user["base_currency"], month)


@analytics_router.get("/categories")
async def category_analytics(
    current_user: CurrentUser,
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
):
    transactions = await list_transactions(current_user["id"])
    return calculate_category_breakdown(transactions, month)


@analytics_router.get("/trends")
async def trend_analytics(
    current_user: CurrentUser,
    months: int = Query(default=6, ge=1, le=24),
):
    transactions = await list_transactions(current_user["id"])
    return calculate_monthly_trends(transactions, months)


@analytics_router.get("/forecast")
async def spending_forecast(
    current_user: CurrentUser,
    months: int = Query(default=6, ge=2, le=12),
):
    transactions = await list_transactions(current_user["id"])
    return forecast_monthly_spending(transactions, months)
