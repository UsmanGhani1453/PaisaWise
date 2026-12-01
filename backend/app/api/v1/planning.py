from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.v1.auth import get_current_user
from app.repositories.planning import (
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


async def _budget_response(budget: dict, user_id: str) -> dict:
    transactions = await list_transactions(user_id)
    return budget_status(budget, transactions)


@budgets_router.get("", response_model=list[BudgetResponse])
async def get_budgets(
    month: str | None = Query(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    current_user: dict = Depends(get_current_user),
):
    budgets = await list_budgets(current_user["id"])
    if month:
        budgets = [budget for budget in budgets if budget["month"] == month]
    return [
        await _budget_response(budget, current_user["id"])
        for budget in budgets
    ]


@budgets_router.post("", response_model=BudgetResponse, status_code=status.HTTP_201_CREATED)
async def add_budget(
    payload: BudgetCreate,
    current_user: dict = Depends(get_current_user),
):
    for existing in await list_budgets(current_user["id"]):
        if (
            existing["month"] == payload.month
            and existing["category"].casefold() == payload.category.strip().casefold()
        ):
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "A budget already exists for this category and month",
            )
    try:
        budget = await create_budget(
            current_user["id"],
            {
                "month": payload.month,
                "category": payload.category.strip(),
                "category_key": payload.category.strip().casefold(),
                "limit_amount": str(payload.limit_amount.quantize(Decimal("0.01"))),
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
    current_user: dict = Depends(get_current_user),
):
    existing = await find_budget(current_user["id"], budget_id)
    if existing is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Budget not found")
    updates = payload.model_dump(exclude_none=True)
    if "category" in updates:
        updates["category"] = updates["category"].strip()
        updates["category_key"] = updates["category"].casefold()
        for budget in await list_budgets(current_user["id"]):
            if (
                budget["_id"] != budget_id
                and budget["month"] == existing["month"]
                and budget["category"].casefold() == updates["category"].casefold()
            ):
                raise HTTPException(
                    status.HTTP_409_CONFLICT,
                    "A budget already exists for this category and month",
                )
    if "limit_amount" in updates:
        updates["limit_amount"] = str(updates["limit_amount"].quantize(Decimal("0.01")))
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
    current_user: dict = Depends(get_current_user),
):
    if not await delete_budget(current_user["id"], budget_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Budget not found")


@goals_router.get("", response_model=list[GoalResponse])
async def get_goals(current_user: dict = Depends(get_current_user)):
    return [goal_progress(goal) for goal in await list_goals(current_user["id"])]


@goals_router.get("/{goal_id}", response_model=GoalResponse)
async def get_goal(
    goal_id: str,
    current_user: dict = Depends(get_current_user),
):
    goal = await find_goal(current_user["id"], goal_id)
    if goal is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Saving goal not found")
    return goal_progress(goal)


@goals_router.post("", response_model=GoalResponse, status_code=status.HTTP_201_CREATED)
async def add_goal(
    payload: GoalCreate,
    current_user: dict = Depends(get_current_user),
):
    goal = await create_goal(
        current_user["id"],
        {
            "name": payload.name.strip(),
            "target_amount": str(payload.target_amount.quantize(Decimal("0.01"))),
            "saved_amount": str(payload.saved_amount.quantize(Decimal("0.01"))),
            "currency": current_user["base_currency"],
            "target_date": payload.target_date,
        },
    )
    return goal_progress(goal)


@goals_router.patch("/{goal_id}", response_model=GoalResponse)
async def edit_goal(
    goal_id: str,
    payload: GoalUpdate,
    current_user: dict = Depends(get_current_user),
):
    existing = await find_goal(current_user["id"], goal_id)
    if existing is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Saving goal not found")
    updates = payload.model_dump(exclude_unset=True)
    for key in ("target_amount", "saved_amount"):
        if key in updates and updates[key] is not None:
            updates[key] = str(updates[key].quantize(Decimal("0.01")))
    if "name" in updates and updates["name"] is not None:
        updates["name"] = updates["name"].strip()
    updated = await update_goal(current_user["id"], goal_id, updates)
    if updated is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Saving goal not found")
    return goal_progress(updated)


@goals_router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_goal(
    goal_id: str,
    current_user: dict = Depends(get_current_user),
):
    if not await delete_goal(current_user["id"], goal_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Saving goal not found")
