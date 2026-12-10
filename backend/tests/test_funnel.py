from accountable.rules import FunnelDeal, funnel


def values(result):
    return {row["stage"]: row["value_cents"] for row in result}


def test_current_stage_counts_for_every_stage_up_to_it():
    result = funnel([FunnelDeal(value_cents=1000, stage="proposal", history=[])])
    assert values(result) == {"new": 1000, "qualified": 1000, "proposal": 1000, "negotiation": 0, "won": 0}


def test_a_lost_deal_counts_up_to_the_stage_it_reached():
    deal = FunnelDeal(
        value_cents=500,
        stage="lost",
        history=[("new", "qualified"), ("qualified", "proposal"), ("proposal", "lost")],
    )
    assert values(funnel([deal])) == {"new": 500, "qualified": 500, "proposal": 500, "negotiation": 0, "won": 0}


def test_lost_never_counts_as_later_than_won():
    deal = FunnelDeal(value_cents=500, stage="lost", history=[("new", "lost")])
    assert values(funnel([deal])) == {"new": 500, "qualified": 0, "proposal": 0, "negotiation": 0, "won": 0}


def test_a_deal_moved_back_keeps_the_furthest_stage_it_reached():
    deal = FunnelDeal(
        value_cents=200, stage="qualified", history=[("qualified", "negotiation"), ("negotiation", "qualified")]
    )
    assert values(funnel([deal]))["negotiation"] == 200


def test_a_deal_is_counted_once_per_stage():
    deal = FunnelDeal(
        value_cents=300,
        stage="won",
        history=[("new", "proposal"), ("proposal", "new"), ("new", "proposal"), ("proposal", "won")],
    )
    assert values(funnel([deal])) == {"new": 300, "qualified": 300, "proposal": 300, "negotiation": 300, "won": 300}


def test_counts_and_share_kept():
    deals = [
        FunnelDeal(value_cents=1000, stage="new", history=[]),
        FunnelDeal(value_cents=1000, stage="won", history=[]),
        FunnelDeal(value_cents=2000, stage="qualified", history=[]),
    ]
    result = funnel(deals)
    assert [row["deals"] for row in result] == [3, 2, 1, 1, 1]
    assert [row["kept_pct"] for row in result] == [None, 75, 33, 100, 100]


def test_share_kept_when_a_stage_is_empty():
    result = funnel([FunnelDeal(value_cents=1000, stage="new", history=[])])
    assert [row["kept_pct"] for row in result] == [None, 0, None, None, None]
