"""Business rules. Pure functions, so they're easy to test and reuse."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

STAGE_ORDER = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")

STAGE_PROBABILITY = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}
STAGE_LABEL = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

UPCOMING_DAYS = 7


def month_start(d: date, months_back: int = 0) -> date:
    """The first day of the month `months_back` months before `d`'s month."""
    year, month0 = divmod(d.year * 12 + d.month - 1 - months_back, 12)
    return date(year, month0 + 1, 1)


def last_months(today: date, count: int) -> list[date]:
    """The first day of each of the last `count` months, oldest first, ending with this month."""
    return [month_start(today, back) for back in range(count - 1, -1, -1)]


def stage_change_updates(old_stage: str, new_stage: str, sent: Mapping, today: date) -> dict:
    """The fields a change of stage sets, unless the same request sent them itself."""
    if new_stage == old_stage:
        return {}
    updates: dict = {}
    if "probability" not in sent:
        updates["probability"] = STAGE_PROBABILITY[new_stage]
    if new_stage in CLOSED_STAGES and "close_date" not in sent:
        updates["close_date"] = today
    return updates


def stage_change_text(from_stage: str, to_stage: str) -> str:
    return f"Moved from {STAGE_LABEL[from_stage]} to {STAGE_LABEL[to_stage]}"


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    return stage in OPEN_STAGES and close_date is not None and close_date < today


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return "scheduled"


def expected_revenue_cents(value_cents: int, stage: str, probability: int) -> int:
    if stage not in OPEN_STAGES:
        return 0
    return round(value_cents * probability / 100)


def win_rate(won: int, lost: int) -> int | None:
    if won + lost == 0:
        return None
    return round(won * 100 / (won + lost))


_NUMBER_WORDS = ["Nothing", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"]


def greeting(now: datetime, overdue_count: int) -> dict[str, str]:
    if now.hour < 12:
        salutation = "Good morning."
    elif now.hour < 18:
        salutation = "Good afternoon."
    else:
        salutation = "Good evening."
    if overdue_count == 0:
        phrase, rest = "Nothing", "is overdue."
    else:
        count = _NUMBER_WORDS[overdue_count] if overdue_count < len(_NUMBER_WORDS) else str(overdue_count)
        noun = "follow-up" if overdue_count == 1 else "follow-ups"
        phrase = f"{count} {noun}"
        rest = "is overdue." if overdue_count == 1 else "are overdue."
    return {"salutation": salutation, "phrase": phrase, "rest": rest}


@dataclass
class FunnelDeal:
    value_cents: int
    stage: str
    # (from_stage, to_stage) for each stage change, in any order.
    history: list[tuple[str, str]] = field(default_factory=list)


def furthest_stage_index(deal: FunnelDeal) -> int:
    """How far along New..Won the deal has ever been. Lost is not a step on the way."""
    seen = {deal.stage, *(s for change in deal.history for s in change)}
    return max(FUNNEL_STAGES.index(s) for s in seen if s in FUNNEL_STAGES) if seen - {"lost"} else 0


def funnel(deals: Iterable[FunnelDeal]) -> list[dict]:
    """Value that reached each stage from New to Won, and the share kept from the stage before."""
    totals = [0] * len(FUNNEL_STAGES)
    counts = [0] * len(FUNNEL_STAGES)
    for deal in deals:
        for i in range(furthest_stage_index(deal) + 1):
            totals[i] += deal.value_cents
            counts[i] += 1
    rows = []
    for i, stage in enumerate(FUNNEL_STAGES):
        before = totals[i - 1] if i else None
        kept = round(totals[i] * 100 / before) if before else None
        rows.append({"stage": stage, "value_cents": totals[i], "deals": counts[i], "kept_pct": kept})
    return rows
