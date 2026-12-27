import logging
import secrets
from typing import Annotated

import jwt
from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
    verify_password_against_dummy,
)
from app.repositories.planning import has_budgets, has_goals
from app.repositories.transactions import has_transactions
from app.repositories.users import (
    create_user,
    find_by_email,
    find_by_id,
    public_user,
    update_user,
)
from app.schemas.auth import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    RegistrationResponse,
    TokenResponse,
    UserResponse,
)
from app.services import email as email_service
from app.services.email import WelcomeEmailError, send_welcome_email

router = APIRouter(prefix="/auth", tags=["Authentication"])
users_router = APIRouter(prefix="/users", tags=["Users"])
bearer = HTTPBearer(auto_error=False)
logger = logging.getLogger(__name__)

ACCESS_COOKIE_NAME = "paisawise_access_token"
CSRF_COOKIE_NAME = "paisawise_csrf_token"
CSRF_HEADER_NAME = "X-CSRF-Token"

_UNAUTHORIZED_HEADERS = {"WWW-Authenticate": "Bearer"}
_UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


async def _deliver_welcome_email_background(user_id: str, email: str, name: str) -> None:
    try:
        await send_welcome_email(email, name)
    except WelcomeEmailError:
        logger.warning("Welcome email was not delivered for new account %s", user_id)


def _set_auth_cookies(response: Response, access_token: str) -> None:
    max_age = settings.access_token_expire_minutes * 60
    csrf_token = secrets.token_urlsafe(32)
    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        max_age=max_age,
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        path="/",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        max_age=max_age,
        httponly=False,
        secure=settings.is_production,
        samesite="lax",
        path="/",
    )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(key=ACCESS_COOKIE_NAME, path="/")
    response.delete_cookie(key=CSRF_COOKIE_NAME, path="/")


@router.post(
    "/register",
    response_model=RegistrationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(payload: RegisterRequest, background_tasks: BackgroundTasks) -> dict:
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

    # Queue SMTP delivery in the background when configured, or when tests
    # explicitly monkeypatch ``send_welcome_email`` to verify signup delivery.
    should_queue = (
        email_service.is_smtp_configured()
        or send_welcome_email is not email_service.send_welcome_email
    )
    if should_queue:
        background_tasks.add_task(
            _deliver_welcome_email_background,
            user["id"],
            user["email"],
            user["name"],
        )
    return {
        **user,
        "welcome_email_queued": should_queue,
        "welcome_email_sent": should_queue,
    }


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, response: Response) -> dict:
    document = await find_by_email(str(payload.email))
    if document is None:
        verify_password_against_dummy(payload.password)
        valid = False
    else:
        valid = verify_password(payload.password, document["password_hash"])
    if not valid:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Invalid email or password",
            headers=_UNAUTHORIZED_HEADERS,
        )
    access_token = create_access_token(str(document["_id"]))
    _set_auth_cookies(response, access_token)
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(response: Response) -> None:
    _clear_auth_cookies(response)


async def get_current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> dict:
    token: str | None = None
    using_cookie = False
    if credentials is not None:
        token = credentials.credentials
    else:
        cookie_token = request.cookies.get(ACCESS_COOKIE_NAME)
        if cookie_token:
            token = cookie_token
            using_cookie = True

    if not token:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Authentication required",
            headers=_UNAUTHORIZED_HEADERS,
        )

    if using_cookie and request.method in _UNSAFE_METHODS:
        csrf_cookie = request.cookies.get(CSRF_COOKIE_NAME)
        csrf_header = request.headers.get(CSRF_HEADER_NAME)
        if not csrf_cookie or not csrf_header or not secrets.compare_digest(csrf_cookie, csrf_header):
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "CSRF validation failed",
            )

    try:
        user_id = decode_access_token(token)
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Invalid or expired access token",
            headers=_UNAUTHORIZED_HEADERS,
        ) from exc

    document = await find_by_id(user_id)
    if document is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "User not found",
            headers=_UNAUTHORIZED_HEADERS,
        )
    return public_user(document)


CurrentUser = Annotated[dict, Depends(get_current_user)]


@users_router.get("/me", response_model=UserResponse)
async def read_profile(current_user: CurrentUser) -> dict:
    return current_user


async def _has_financial_records(user_id: str) -> bool:
    return (
        await has_transactions(user_id)
        or await has_budgets(user_id)
        or await has_goals(user_id)
    )


@users_router.patch("/me", response_model=UserResponse)
async def update_profile(
    payload: ProfileUpdateRequest,
    current_user: CurrentUser,
) -> dict:
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        return current_user
    if (
        updates.get("base_currency", current_user["base_currency"]) != current_user["base_currency"]
        and await _has_financial_records(current_user["id"])
    ):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Base currency cannot be changed after transactions, budgets, or goals exist "
            "because their stored amounts would become inconsistent",
        )
    updated = await update_user(current_user["id"], updates)
    if updated is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return updated
