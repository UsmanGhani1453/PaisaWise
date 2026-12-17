from datetime import date, datetime
from typing import Any


def to_storage(fields: dict[str, Any]) -> dict[str, Any]:
    """Convert values that BSON cannot encode into storable equivalents.

    MongoDB stores ``datetime`` values natively but rejects plain ``date``
    objects, so calendar dates are stored as ISO-8601 strings (``YYYY-MM-DD``).
    ISO strings also sort chronologically and support month prefix matching.
    """
    return {
        key: value.isoformat()
        if isinstance(value, date) and not isinstance(value, datetime)
        else value
        for key, value in fields.items()
    }
