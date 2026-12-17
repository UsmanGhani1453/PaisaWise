import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from app.core.config import settings

logger = logging.getLogger(__name__)


class WelcomeEmailError(Exception):
    pass


def validate_smtp_configuration() -> None:
    if not settings.smtp_host:
        raise WelcomeEmailError("SMTP is not configured")
    if settings.smtp_use_ssl and settings.smtp_use_starttls:
        raise WelcomeEmailError("Choose either SMTP SSL or STARTTLS, not both")
    if bool(settings.smtp_username) != bool(settings.smtp_password):
        raise WelcomeEmailError("SMTP username and password must both be configured")


def is_smtp_configured() -> bool:
    try:
        validate_smtp_configuration()
    except WelcomeEmailError:
        return False
    return True


def _send_welcome_email(recipient: str, name: str) -> None:
    validate_smtp_configuration()

    message = EmailMessage()
    message["Subject"] = "Welcome to PaisaWise"
    message["From"] = formataddr((settings.smtp_from_name, settings.smtp_from_email))
    message["To"] = recipient
    message.set_content(
        f"""Hi {name},

Welcome to PaisaWise! Your account is ready.

You can now track transactions, plan budgets, and follow your saving goals.

Thanks,
The PaisaWise team
"""
    )

    try:
        if settings.smtp_use_ssl:
            with smtplib.SMTP_SSL(
                settings.smtp_host,
                settings.smtp_port,
                timeout=10,
                context=ssl.create_default_context(),
            ) as server:
                if settings.smtp_username and settings.smtp_password:
                    server.login(settings.smtp_username, settings.smtp_password)
                server.send_message(message)
            return

        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            if settings.smtp_use_starttls:
                server.starttls(context=ssl.create_default_context())
            if settings.smtp_username and settings.smtp_password:
                server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(message)
    except (OSError, smtplib.SMTPException, ssl.SSLError) as exc:
        logger.warning("PaisaWise SMTP delivery failed", exc_info=exc)
        raise WelcomeEmailError("Welcome email delivery failed") from exc


async def send_welcome_email(recipient: str, name: str) -> None:
    await asyncio.to_thread(_send_welcome_email, recipient, name)
