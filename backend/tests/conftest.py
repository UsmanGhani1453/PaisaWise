import os

import pytest

os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:1"
os.environ["ALLOW_IN_MEMORY_FALLBACK"] = "true"


@pytest.fixture(autouse=True)
def clear_client_cookies(request: pytest.FixtureRequest):
    """Stop a login in one test from authenticating the next one."""
    client = getattr(request.module, "client", None)
    if client is not None:
        client.cookies.clear()
