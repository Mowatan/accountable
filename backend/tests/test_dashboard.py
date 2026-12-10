"""Every dashboard figure against a small hand-built dataset. Today is Monday 7 December 2026."""

import pytest


@pytest.fixture
def data(api):
    org = api.org()
    other = api.org(name="Beta Ltd")
    contact = api.contact(organization_id=org["id"])
    o = org["id"]
    deals = {
        "won_dec": api.deal(o, name="Won Dec", stage="won", value_cents=24_300_00, close_date="2026-12-03"),
        "won_oct": api.deal(o, name="Won Oct", stage="won", value_cents=72_100_00, close_date="2026-10-15"),
        "won_old": api.deal(o, name="Won last year", stage="won", value_cents=10_000_00, close_date="2025-11-30"),
        "lost_nov": api.deal(o, name="Lost Nov", stage="lost", value_cents=5_000_00, close_date="2026-11-20"),
        "new": api.deal(o, name="New one", stage="new", value_cents=10_000_00, close_date="2027-01-15"),
        "proposal": api.deal(
            other["id"], name="Proposal one", stage="proposal", value_cents=40_000_00, close_date="2026-12-01"
        ),
        "negotiation": api.deal(
            o,
            name="Negotiation one",
            stage="negotiation",
            value_cents=20_000_00,
            probability=60,
            close_date="2027-02-01",
        ),
    }
    activities = {
        "overdue_old": api.activity(
            contact_id=contact["id"],
            description="Oldest overdue",
            follow_up_date="2026-12-01",
            occurred_at="2026-11-20T10:00:00",
        ),
        "overdue": api.activity(
            contact_id=contact["id"],
            description="Overdue",
            follow_up_date="2026-12-04",
            occurred_at="2026-11-25T10:00:00",
        ),
        "today": api.activity(
            deal_id=deals["proposal"]["id"],
            description="Due today",
            follow_up_date="2026-12-07",
            occurred_at="2026-12-01T10:00:00",
        ),
        "week": api.activity(
            contact_id=contact["id"],
            description="In a week",
            follow_up_date="2026-12-14",
            occurred_at="2026-12-02T10:00:00",
        ),
        "later": api.activity(
            contact_id=contact["id"],
            description="Later",
            follow_up_date="2026-12-15",
            occurred_at="2026-12-03T10:00:00",
        ),
        "done": api.activity(
            contact_id=contact["id"],
            description="Done already",
            follow_up_date="2026-12-02",
            done=True,
            occurred_at="2026-11-28T10:00:00",
        ),
    }
    return deals, activities


def test_headline_figures(api, data):
    h = api.get("/api/dashboard")["headline"]
    assert (h["won_this_month_cents"], h["won_this_month_count"]) == (24_300_00, 1)
    assert (h["open_pipeline_cents"], h["open_count"]) == (70_000_00, 3)
    assert h["expected_cents"] == 1_000_00 + 20_000_00 + 12_000_00
    assert (h["won_12m_cents"], h["won_12m_count"], h["lost_12m_count"]) == (96_400_00, 2, 1)
    assert h["win_rate"] == 67
    assert h["late_count"] == 1


def test_months(api, data):
    months = api.get("/api/dashboard")["months"]
    assert len(months) == 12
    assert months[0]["month"] == "2026-01" and months[-1]["month"] == "2026-12"
    by_month = {m["month"]: m for m in months}
    assert by_month["2026-10"]["won_cents"] == 72_100_00
    assert by_month["2026-12"]["won_count"] == 1 and by_month["2026-12"]["partial"] is True
    assert by_month["2026-11"]["lost_count"] == 1 and by_month["2026-11"]["partial"] is False
    assert sum(m["won_cents"] for m in months) == 96_400_00


def test_pipeline_by_stage(api, data):
    pipeline = {p["stage"]: p for p in api.get("/api/dashboard")["pipeline"]}
    assert list(pipeline) == ["new", "qualified", "proposal", "negotiation"]
    assert pipeline["proposal"] == {
        "stage": "proposal",
        "count": 1,
        "probability": 50,
        "value_cents": 40_000_00,
        "expected_cents": 20_000_00,
    }
    assert pipeline["qualified"]["count"] == 0
    assert pipeline["negotiation"]["expected_cents"] == 12_000_00


def test_funnel(api, data):
    deals, _ = data
    api.move(deals["new"]["id"], "proposal", 0)
    api.move(deals["new"]["id"], "lost", 0)
    funnel = {f["stage"]: f["value_cents"] for f in api.get("/api/dashboard")["funnel"]}
    assert funnel["new"] == sum(d["value_cents"] for d in deals.values())
    assert funnel["proposal"] == 24_300_00 + 72_100_00 + 10_000_00 + 40_000_00 + 20_000_00 + 10_000_00
    assert funnel["won"] == 24_300_00 + 72_100_00 + 10_000_00


def test_follow_ups_overdue_first_then_the_next_7_days(api, data):
    dashboard = api.get("/api/dashboard")
    assert [a["description"] for a in dashboard["follow_ups"]] == [
        "Oldest overdue",
        "Overdue",
        "Due today",
        "In a week",
    ]
    assert [a["follow_up_state"] for a in dashboard["follow_ups"]] == ["overdue", "overdue", "upcoming", "upcoming"]
    assert dashboard["follow_ups"][2]["organization_name"] == "Beta Ltd"
    assert dashboard["overdue_count"] == 2


def test_marking_done_takes_it_off(api, data):
    _, activities = data
    api.patch(f"/api/activities/{activities['overdue']['id']}", done=True)
    dashboard = api.get("/api/dashboard")
    assert "Overdue" not in [a["description"] for a in dashboard["follow_ups"]]
    assert dashboard["greeting"] == {"salutation": "Good morning.", "phrase": "One follow-up", "rest": "is overdue."}


def test_greeting(api, data):
    assert api.get("/api/dashboard")["greeting"]["phrase"] == "Two follow-ups"


def test_recent_activity_is_the_6_newest(api, data):
    deals, _ = data
    api.patch(f"/api/deals/{deals['new']['id']}", stage="qualified")
    recent = api.get("/api/dashboard")["recent_activity"]
    assert len(recent) == 6
    assert recent[0]["description"] == "Moved from New to Qualified"
    assert [a["description"] for a in recent[1:]] == ["Later", "In a week", "Due today", "Done already", "Overdue"]


def test_marking_a_deal_won_shows_straight_away(api, data):
    deals, _ = data
    api.move(deals["negotiation"]["id"], "won", 0)
    h = api.get("/api/dashboard")["headline"]
    assert (h["won_this_month_cents"], h["won_this_month_count"]) == (44_300_00, 2)
    assert h["open_count"] == 2


def test_no_closed_deals(api):
    h = api.get("/api/dashboard")["headline"]
    assert h["win_rate"] is None
    assert h["open_pipeline_cents"] == 0


def test_seeded_dashboard_has_something_everywhere(client):
    d = client.get("/api/dashboard").json()
    assert d["headline"]["open_count"] == 12
    assert d["headline"]["late_count"] >= 3
    assert d["overdue_count"] >= 3
    assert len(d["follow_ups"]) >= 6
    assert len(d["recent_activity"]) == 6
    assert sum(m["won_count"] for m in d["months"]) == 12
