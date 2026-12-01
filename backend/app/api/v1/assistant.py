from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.v1.auth import get_current_user
from app.core.config import settings
from app.repositories.planning import list_budgets, list_goals
from app.repositories.transactions import list_transactions
from app.schemas.assistant import AssistantQuestion
from app.services.analytics import calculate_category_breakdown, calculate_summary
from app.services.assistant import AIServiceUnavailable, generate_financial_answer
from app.services.planning import budget_status, goal_progress

router = APIRouter(prefix="/assistant", tags=["AI Assistant"])


@router.post("/ask")
async def ask_financial_assistant(
    payload: AssistantQuestion,
    current_user: dict = Depends(get_current_user),
):
    transactions = await list_transactions(current_user["id"])
    current_month = date.today().strftime("%Y-%m")
    budgets = await list_budgets(current_user["id"])
    goals = await list_goals(current_user["id"])
    context = {
        "base_currency": current_user["base_currency"],
        "month": current_month,
        "monthly_summary": calculate_summary(
            transactions, current_user["base_currency"], current_month
        ),
        "expense_categories": calculate_category_breakdown(transactions, current_month),
        "budgets": [
            budget_status(item, transactions)
            for item in budgets if item["month"] == current_month
        ],
        "saving_goals": [goal_progress(item) for item in goals],
    }
    try:
        answer = await generate_financial_answer(payload.question.strip(), context)
    except AIServiceUnavailable as exc:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "AI assistant is unavailable. Configure AI_BASE_URL and AI_MODEL, then try again.",
        ) from exc
    return {"answer": answer, "model": settings.ai_model}
