from decimal import Decimal

from fastapi import APIRouter, HTTPException, Query, status

from app.api.v1.auth import CurrentUser
from app.repositories.planning import (
    BUDGET_DUPLICATE_MESSAGE,
    create_budget,
    create_goal,
    delete_budget,
    delete_goal,
    find_budget,
    find_goal,
    list_budgets,
    list_goals,
    update_budget,
    update_goal,
)
from app.repositories.transactions import list_transactions
from app.schemas.common import MONTH_PATTERN
from app.schemas.planning import (
    BudgetCreate,
    BudgetResponse,
    BudgetUpdate,
    GoalCreate,
    GoalResponse,
    GoalUpdate,
)
from app.services.planning import budget_status, goal_progress

budgets_router = APIRouter(prefix="/budgets", tags=["Budgets"])
goals_router = APIRouter(prefix="/goals", tags=["Savings Goals"])

CENT = Decimal("0.01")


async def _budget_response(budget: dict, user_id: str) -> dict:
    return budget_status(budget, await list_transactions(user_id))


async def _ensure_unique_budget(
    user_id: str, month: str, category: str, exclude_id: str | None = None
) -> None:
    category_key = category.casefold()
    for budget in await list_budgets(user_id):
        if (
            budget["_id"] != exclude_id
            and budget["month"] == month
            and budget["category"].casefold() == category_key
        ):
            raise HTTPException(status.HTTP_409_CONFLICT, BUDGET_DUPLICATE_MESSAGE)


@budgets_router.get("", response_model=list[BudgetResponse])
async def get_budgets(
    current_user: CurrentUser,
    month: str | None = Query(default=None, pattern=MONTH_PATTERN),
):
    budgets = await list_budgets(current_user["id"])
    if month:
        budgets = [budget for budget in budgets if budget["month"] == month]
    if not budgets:
        return []
    transactions = await list_transactions(current_user["id"])
    return [budget_status(budget, transactions) for budget in budgets]


@budgets_router.post("", response_model=BudgetResponse, status_code=status.HTTP_201_CREATED)
async def add_budget(
    payload: BudgetCreate,
    current_user: CurrentUser,
):
    category = payload.category.strip()
    await _ensure_unique_budget(current_user["id"], payload.month, category)
    try:
        budget = await create_budget(
            current_user["id"],
            {
                "month": payload.month,
                "category": category,
                "category_key": category.casefold(),
                "limit_amount": str(payload.limit_amount.quantize(CENT)),
                "currency": current_user["base_currency"],
            },
        )
    except ValueError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    return await _budget_response(budget, current_user["id"])


@budgets_router.patch("/{budget_id}", response_model=BudgetResponse)
async def edit_budget(
    budget_id: str,
    payload: BudgetUpdate,
    current_user: CurrentUser,
):
    existing = await find_budget(current_user["id"], budget_id)
    if existing is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Budget not found")
    updates = payload.model_dump(exclude_none=True)
    if "category" in updates:
        updates["category"] = updates["category"].strip()
        updates["category_key"] = updates["category"].casefold()
        await _ensure_unique_budget(
            current_user["id"], existing["month"], updates["category"], exclude_id=budget_id
        )
    if "limit_amount" in updates:
        updates["limit_amount"] = str(updates["limit_amount"].quantize(CENT))
    if not updates:
        return await _budget_response(existing, current_user["id"])
    try:
        updated = await update_budget(current_user["id"], budget_id, updates)
    except ValueError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    if updated is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Budget not found")
    return await _budget_response(updated, current_user["id"])


@budgets_router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_budget(
    budget_id: str,
    current_user: CurrentUser,
):
    if not await delete_budget(current_user["id"], budget_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Budget not found")


@goals_router.get("", response_model=list[GoalResponse])
async def get_goals(current_user: CurrentUser):
    return [goal_progress(goal) for goal in await list_goals(current_user["id"])]


@goals_router.get("/{goal_id}", response_model=GoalResponse)
async def get_goal(
    goal_id: str,
    current_user: CurrentUser,
):
    goal = await find_goal(current_user["id"], goal_id)
    if goal is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Saving goal not found")
    return goal_progress(goal)


@goals_router.post("", response_model=GoalResponse, status_code=status.HTTP_201_CREATED)
async def add_goal(
    payload: GoalCreate,
    current_user: CurrentUser,
):
    try:
        goal = await create_goal(
            current_user["id"],
            {
                "name": payload.name.strip(),
                "target_amount": str(payload.target_amount.quantize(CENT)),
                "saved_amount": str(payload.saved_amount.quantize(CENT)),
                "currency": current_user["base_currency"],
                "target_date": payload.target_date,
            },
        )
    except ValueError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    return goal_progress(goal)


@goals_router.patch("/{goal_id}", response_model=GoalResponse)
async def edit_goal(
    goal_id: str,
    payload: GoalUpdate,
    current_user: CurrentUser,
):
    existing = await find_goal(current_user["id"], goal_id)
    if existing is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Saving goal not found")
    # ``target_date`` may be explicitly set to null to clear it; every other
    # field is required on the stored goal, so an explicit null is ignored.
    updates = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if value is not None or key == "target_date"
    }
    for key in ("target_amount", "saved_amount"):
        if key in updates:
            updates[key] = str(updates[key].quantize(CENT))
    if "name" in updates:
        updates["name"] = updates["name"].strip()
    if not updates:
        return goal_progress(existing)
    try:
        updated = await update_goal(current_user["id"], goal_id, updates)
    except ValueError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    if updated is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Saving goal not found")
    return goal_progress(updated)


@goals_router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_goal(
    goal_id: str,
    current_user: CurrentUser,
):
    if not await delete_goal(current_user["id"], goal_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Saving goal not found")
