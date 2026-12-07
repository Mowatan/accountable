import pytest


@pytest.fixture
def board(api):
    """Four deals in New, in order A B C D from the top, and one in Proposal."""
    org = api.org()
    ids = {}
    for name in "DCBA":  # each new deal goes on top
        ids[name] = api.deal(org["id"], name=name)["id"]
    ids["P"] = api.deal(org["id"], name="P", stage="proposal")["id"]
    return ids


def column(deals, stage):
    return [d["name"] for d in sorted((d for d in deals if d["stage"] == stage), key=lambda d: d["position"])]


def positions_are_tidy(deals):
    by_stage = {}
    for d in deals:
        by_stage.setdefault(d["stage"], []).append(d["position"])
    return all(sorted(p) == list(range(len(p))) for p in by_stage.values())


@pytest.mark.parametrize(
    ("name", "index", "expected"),
    [("C", 0, "CABD"), ("A", 3, "BCDA"), ("A", 2, "BCAD"), ("D", 1, "ADBC"), ("B", 1, "ABCD"), ("A", 99, "BCDA")],
)
def test_move_within_a_column(api, board, name, index, expected):
    deals = api.move(board[name], "new", index)
    assert "".join(column(deals, "new")) == expected
    assert positions_are_tidy(deals)


def test_moving_within_a_column_writes_no_stage_change(api, board):
    api.move(board["C"], "new", 0)
    assert api.get(f"/api/deals/{board['C']}")["timeline"] == []


@pytest.mark.parametrize(("index", "expected"), [(0, ["B", "P"]), (1, ["P", "B"]), (5, ["P", "B"])])
def test_move_across_columns(api, board, index, expected):
    deals = api.move(board["B"], "proposal", index)
    assert column(deals, "proposal") == expected
    assert column(deals, "new") == ["A", "C", "D"]
    assert positions_are_tidy(deals)
    moved = next(d for d in deals if d["name"] == "B")
    assert moved["probability"] == 50
    [entry] = api.get(f"/api/deals/{board['B']}")["timeline"]
    assert entry["description"] == "Moved from New to Proposal"


def test_move_to_won_sets_close_date_and_probability(api, board):
    deals = api.move(board["A"], "won", 0)
    won = next(d for d in deals if d["name"] == "A")
    assert (won["stage"], won["probability"], won["close_date"]) == ("won", 100, "2026-12-07")


def test_move_to_lost(api, board):
    deals = api.move(board["P"], "lost", 0)
    lost = next(d for d in deals if d["name"] == "P")
    assert (lost["probability"], lost["close_date"], lost["expected_cents"]) == (0, "2026-12-07", 0)


def test_order_survives_a_reload(api, board):
    api.move(board["D"], "new", 0)
    assert column(api.get("/api/deals"), "new") == ["D", "A", "B", "C"]


def test_unknown_deal_is_404(api):
    assert api.client.post("/api/deals/999/move", json={"stage": "new", "index": 0}).status_code == 404


def test_bad_stage_or_index_is_422(api, board):
    assert api.client.post(f"/api/deals/{board['A']}/move", json={"stage": "maybe", "index": 0}).status_code == 422
    assert api.client.post(f"/api/deals/{board['A']}/move", json={"stage": "new", "index": -1}).status_code == 422
