import logging

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.repositories.users import create_user, find_by_email, find_by_id, update_user
from app.repositories.transactions import list_transactions
from app.schemas.auth import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    RegistrationResponse,
    TokenResponse,
    UserResponse,
)
from app.services.email import WelcomeEmailError, send_welcome_email

router = APIRouter(prefix="/auth", tags=["Authentication"])
users_router = APIRouter(prefix="/users", tags=["Users"])
bearer = HTTPBearer(auto_error=False)
logger = logging.getLogger(__name__)


@router.post(
    "/register",
    response_model=RegistrationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(payload: RegisterRequest) -> dict:
    if await find_by_email(str(payload.email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "A user with this email already exists")
    try:
        user = await create_user(
            payload.name,
            str(payload.email),
            hash_password(payload.password),
            payload.base_currency,
        )
    except ValueError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    try:
        await send_welcome_email(user["email"], user["name"])
    except WelcomeEmailError:
        logger.warning("Welcome email was not delivered for new account %s", user["id"])
        email_sent = False
    else:
        email_sent = True
    return {**user, "welcome_email_sent": email_sent}


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest) -> dict:
    document = await find_by_email(str(payload.email))
    if document is None or not verify_password(payload.password, document["password_hash"]):
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {"access_token": create_access_token(str(document["_id"])), "token_type": "bearer"}


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict:
    if credentials is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        user_id = decode_access_token(credentials.credentials)
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    document = await find_by_id(user_id)
    if document is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    if "_id" in document:
        return {
            "id": str(document["_id"]),
            "name": document["name"],
            "email": document["email"],
            "base_currency": document["base_currency"],
            "preferred_currencies": document["preferred_currencies"],
            "created_at": document["created_at"],
        }
    return document


@users_router.get("/me", response_model=UserResponse)
async def read_profile(current_user: dict = Depends(get_current_user)) -> dict:
    return current_user


@users_router.patch("/me", response_model=UserResponse)
async def update_profile(
    payload: ProfileUpdateRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    updates = {key: value for key, value in payload.model_dump().items() if value is not None}
    if not updates:
        return current_user
    if (
        updates.get("base_currency")
        and updates["base_currency"] != current_user["base_currency"]
        and await list_transactions(current_user["id"])
    ):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Base currency cannot be changed after transactions exist because historical conversion snapshots would become inconsistent",
        )
    updated = await update_user(current_user["id"], updates)
    if updated is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return updated
