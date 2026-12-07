from collections import Counter
from datetime import timedelta

from sqlalchemy import select

from accountable import clock, db, rules, seed


def rows(engine, table):
    with engine.connect() as conn:
        return [r._asdict() for r in conn.execute(select(table))]


def seeded(engine):
    seed.reset(engine)
    return {name: rows(engine, getattr(db, name)) for name in ("organizations", "contacts", "deals", "activities")}


def test_amounts(test_database):
    data = seeded(test_database)
    assert len(data["organizations"]) == 12
    assert len({o["industry"] for o in data["organizations"]}) >= 6
    assert len(data["contacts"]) == 40
    assert len(data["deals"]) == 30
    regular = [a for a in data["activities"] if a["type"] != "stage_change"]
    assert 70 <= len(regular) <= 90


def test_every_status_and_stage(test_database):
    data = seeded(test_database)
    assert {c["status"] for c in data["contacts"]} == set(db.STATUSES)
    assert {d["stage"] for d in data["deals"]} == set(db.STAGES)
    assert {a["type"] for a in data["activities"]} == set(db.ACTIVITY_TYPES)


def test_spread_over_the_past_12_months(test_database):
    data = seeded(test_database)
    today = clock.today()
    won_months = {(d["close_date"].year, d["close_date"].month) for d in data["deals"] if d["stage"] == "won"}
    lost_months = {(d["close_date"].year, d["close_date"].month) for d in data["deals"] if d["stage"] == "lost"}
    assert len(won_months) == 12
    assert len(lost_months) >= 5
    oldest = min(a["occurred_at"] for a in data["activities"])
    assert oldest >= clock.now() - timedelta(days=366)
    assert max(a["occurred_at"] for a in data["activities"]) <= clock.now()
    for d in data["deals"]:
        if d["stage"] in rules.CLOSED_STAGES:
            assert d["close_date"] <= today


def test_open_deals_close_in_the_next_3_months_or_are_late(test_database):
    data = seeded(test_database)
    today = clock.today()
    open_deals = [d for d in data["deals"] if d["stage"] in rules.OPEN_STAGES]
    late = [d for d in open_deals if rules.is_late(d["stage"], d["close_date"], today)]
    assert len(late) >= 3
    for d in open_deals:
        assert d["close_date"] <= today + timedelta(days=92)


def test_follow_ups_overdue_and_due_soon(test_database):
    data = seeded(test_database)
    states = Counter(
        rules.follow_up_state(a["follow_up_date"], a["done"], clock.today()) for a in data["activities"]
    )
    assert states["overdue"] >= 3
    assert states["upcoming"] >= 3


def test_history_matches_every_deals_stage(test_database):
    data = seeded(test_database)
    changes = sorted(
        (a for a in data["activities"] if a["type"] == "stage_change"), key=lambda a: a["occurred_at"]
    )
    for deal in data["deals"]:
        own = [a for a in changes if a["deal_id"] == deal["id"]]
        if deal["stage"] == "new":
            assert own == []
            continue
        assert own, deal["name"]
        assert own[0]["from_stage"] == "new"
        assert own[-1]["to_stage"] == deal["stage"]
        for before, after in zip(own, own[1:]):
            assert before["to_stage"] == after["from_stage"]


def test_positions_are_0_to_n_in_each_column(test_database):
    data = seeded(test_database)
    by_stage: dict[str, list[int]] = {}
    for d in data["deals"]:
        by_stage.setdefault(d["stage"], []).append(d["position"])
    for positions in by_stage.values():
        assert sorted(positions) == list(range(len(positions)))


def test_same_data_every_run_apart_from_dates(test_database):
    first = seeded(test_database)
    second = seeded(test_database)
    strip = lambda rs: [{k: v for k, v in r.items() if k not in ("created_at", "updated_at")} for r in rs]
    for name in first:
        assert strip(first[name]) == strip(second[name])


def test_reseeding_replaces_everything(test_database):
    seeded(test_database)
    with test_database.begin() as conn:
        conn.execute(db.organizations.insert().values(name="Extra Co"))
    data = seeded(test_database)
    assert "Extra Co" not in {o["name"] for o in data["organizations"]}


def test_seeds_an_empty_database_on_startup(client, test_database):
    assert len(rows(test_database, db.organizations)) == 12


def test_dates_follow_the_day_the_seed_runs(test_database):
    first = seeded(test_database)
    clock.set_now(clock.now() + timedelta(days=40))
    later = seeded(test_database)
    late_before = sorted(d["close_date"] for d in first["deals"] if d["stage"] == "won")[-1]
    late_after = sorted(d["close_date"] for d in later["deals"] if d["stage"] == "won")[-1]
    assert late_after > late_before


import pytest
from datetime import datetime


@pytest.mark.parametrize(
    "when",
    [datetime(2027, 1, 1, 0, 5), datetime(2028, 2, 29, 23, 50), datetime(2027, 3, 31, 12), datetime(2027, 7, 1, 8)],
)
def test_seeds_cleanly_on_awkward_dates(test_database, when):
    clock.set_now(when)
    data = seeded(test_database)
    today = when.date()
    late = [d for d in data["deals"] if rules.is_late(d["stage"], d["close_date"], today)]
    assert len(late) >= 3
    assert all(a["occurred_at"] <= when for a in data["activities"])
    states = Counter(rules.follow_up_state(a["follow_up_date"], a["done"], today) for a in data["activities"])
    assert states["overdue"] >= 3 and states["upcoming"] >= 3


def test_funnel_from_the_seed_never_grows(test_database):
    data = seeded(test_database)
    history: dict[int, list] = {}
    for a in data["activities"]:
        if a["type"] == "stage_change":
            history.setdefault(a["deal_id"], []).append((a["from_stage"], a["to_stage"]))
    rows_ = rules.funnel(
        rules.FunnelDeal(d["value_cents"], d["stage"], history.get(d["id"], [])) for d in data["deals"]
    )
    values = [r["value_cents"] for r in rows_]
    assert values == sorted(values, reverse=True)
    assert rows_[0]["deals"] == 30
    assert rows_[-1]["value_cents"] == sum(d["value_cents"] for d in data["deals"] if d["stage"] == "won")
