"""The app's sense of "now", in the computer's local time.

Every rule reads the date from here, so tests can fix it.
"""

from datetime import date, datetime

_fixed_now: datetime | None = None


def now() -> datetime:
    return _fixed_now if _fixed_now is not None else datetime.now().replace(microsecond=0)


def today() -> date:
    return now().date()


def set_now(value: datetime | None) -> None:
    """Fix the clock to `value`, or release it with None. For tests only."""
    global _fixed_now
    _fixed_now = value
