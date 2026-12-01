import smtplib
from email.message import EmailMessage

import pytest

from app.core.config import settings
from app.services import email


def test_welcome_email_uses_configured_smtp(monkeypatch: pytest.MonkeyPatch):
    sent_messages: list[EmailMessage] = []

    class SmtpServer:
        def __init__(self, host: str, port: int, timeout: int):
            assert (host, port, timeout) == ("smtp.example.com", 587, 10)

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def starttls(self, context):
            assert context is not None

        def login(self, username: str, password: str):
            assert (username, password) == ("smtp-user", "smtp-password")

        def send_message(self, message: EmailMessage):
            sent_messages.append(message)

    monkeypatch.setattr(settings, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(settings, "smtp_port", 587)
    monkeypatch.setattr(settings, "smtp_username", "smtp-user")
    monkeypatch.setattr(settings, "smtp_password", "smtp-password")
    monkeypatch.setattr(settings, "smtp_from_email", "hello@example.com")
    monkeypatch.setattr(settings, "smtp_use_starttls", True)
    monkeypatch.setattr(settings, "smtp_use_ssl", False)
    monkeypatch.setattr(smtplib, "SMTP", SmtpServer)

    email._send_welcome_email("new-user@example.com", "New User")

    assert len(sent_messages) == 1
    assert sent_messages[0]["To"] == "new-user@example.com"
    assert sent_messages[0]["Subject"] == "Welcome to PaisaWise"
    assert "Hi New User" in sent_messages[0].get_content()


def test_welcome_email_requires_smtp_configuration(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "smtp_host", None)

    with pytest.raises(email.WelcomeEmailError, match="SMTP is not configured"):
        email._send_welcome_email("new-user@example.com", "New User")
