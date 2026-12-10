from datetime import timedelta

from fastapi import APIRouter
from sqlalchemy import select

from accountable import clock, rules
from accountable import queries as q
from accountable.routers.deps import Conn

router = APIRouter(prefix="/dashboard", tags=["dashboard"])
activities = q.activities


@router.get("")
def dashboard(conn: Conn) -> dict:
    """Every dashboard figure, worked out from the current data on each request."""
    now = clock.now()
    today = now.date()
    deals = q.list_deals(conn)
    open_deals = [d for d in deals if d["stage"] in rules.OPEN_STAGES]

    months = rules.last_months(today, 12)
    this_month = months[-1]
    window_start = months[0]

    def closed_in(stage: str, start, end=None) -> list[dict]:
        return [
            d
            for d in deals
            if d["stage"] == stage
            and d["close_date"]
            and d["close_date"] >= start
            and (end is None or d["close_date"] < end)
        ]

    by_month = []
    for i, start in enumerate(months):
        end = months[i + 1] if i + 1 < len(months) else None
        won = closed_in("won", start, end)
        by_month.append(
            {
                "month": start.isoformat()[:7],
                "won_cents": sum(d["value_cents"] for d in won),
                "won_count": len(won),
                "lost_count": len(closed_in("lost", start, end)),
                "partial": start == this_month,
            }
        )

    won_month = closed_in("won", this_month)
    won_year = closed_in("won", window_start)
    lost_year = closed_in("lost", window_start)

    pipeline = []
    for stage in rules.OPEN_STAGES:
        in_stage = [d for d in open_deals if d["stage"] == stage]
        pipeline.append(
            {
                "stage": stage,
                "count": len(in_stage),
                "probability": rules.STAGE_PROBABILITY[stage],
                "value_cents": sum(d["value_cents"] for d in in_stage),
                "expected_cents": sum(d["expected_cents"] for d in in_stage),
            }
        )

    history: dict[int, list[tuple[str, str]]] = {}
    changes = select(activities.c.deal_id, activities.c.from_stage, activities.c.to_stage).where(
        activities.c.type == "stage_change", activities.c.deal_id.is_not(None)
    )
    for deal_id, from_stage, to_stage in conn.execute(changes):
        history.setdefault(deal_id, []).append((from_stage, to_stage))
    funnel = rules.funnel(rules.FunnelDeal(d["value_cents"], d["stage"], history.get(d["id"], [])) for d in deals)

    horizon = today + timedelta(days=rules.UPCOMING_DAYS)
    follow_ups = q.list_activities(
        conn,
        activities.c.follow_up_date.is_not(None),
        activities.c.done.is_(False),
        activities.c.follow_up_date <= horizon,
    )
    # Overdue first, oldest first, then the next 7 days.
    follow_ups.sort(key=lambda a: (a["follow_up_date"], a["id"]))
    overdue = sum(1 for a in follow_ups if a["follow_up_state"] == "overdue")

    return {
        "now": now,
        "greeting": rules.greeting(now, overdue),
        "headline": {
            "won_this_month_cents": sum(d["value_cents"] for d in won_month),
            "won_this_month_count": len(won_month),
            "open_pipeline_cents": sum(d["value_cents"] for d in open_deals),
            "open_count": len(open_deals),
            "expected_cents": sum(d["expected_cents"] for d in open_deals),
            "won_12m_cents": sum(d["value_cents"] for d in won_year),
            "won_12m_count": len(won_year),
            "lost_12m_count": len(lost_year),
            "win_rate": rules.win_rate(len(won_year), len(lost_year)),
            "late_count": sum(1 for d in open_deals if d["late"]),
        },
        "months": by_month,
        "pipeline": pipeline,
        "funnel": funnel,
        "follow_ups": follow_ups,
        "overdue_count": overdue,
        "recent_activity": q.list_activities(conn, activities.c.occurred_at <= now, limit=6),
    }
