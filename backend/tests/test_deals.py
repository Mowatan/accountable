from conftest import errors


def stage_changes(api, deal_id):
    return [a for a in api.get(f"/api/deals/{deal_id}")["timeline"] if a["type"] == "stage_change"]


def test_organization_required(api):
    response = api.client.post("/api/deals", json={"name": "Renewal"})
    assert errors(response) == {"organization_id": "Choose an organization"}
    response = api.client.post("/api/deals", json={"name": "Renewal", "organization_id": 999})
    assert errors(response) == {"organization_id": "Choose an organization from the list"}
    deal = api.deal(api.org()["id"])
    response = api.client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None})
    assert errors(response) == {"organization_id": "Choose an organization"}


def test_value_and_probability_checks(api):
    org = api.org()
    body = {"name": "Renewal", "organization_id": org["id"]}
    assert errors(api.client.post("/api/deals", json={**body, "value_cents": -1})) == {
        "value_cents": "Enter a value of zero or more"
    }
    for bad in (-1, 101):
        assert errors(api.client.post("/api/deals", json={**body, "probability": bad})) == {
            "probability": "Enter a whole number from 0 to 100"
        }
    assert errors(api.client.post("/api/deals", json={**body, "probability": 12.5})) == {
        "probability": "Enter a whole number"
    }
    assert errors(api.client.post("/api/deals", json={**body, "stage": "maybe"})) == {
        "stage": "Choose one of the options"
    }


def test_a_new_deal_starts_at_its_stages_probability_at_the_top(api):
    org = api.org()
    first = api.deal(org["id"], stage="proposal")
    second = api.deal(org["id"], stage="proposal", name="Second")
    assert second["probability"] == 50
    assert second["position"] == 0
    assert api.get(f"/api/deals/{first['id']}")["position"] == 1
    assert api.deal(org["id"], probability=33)["probability"] == 33


def test_a_deal_added_as_won_or_lost_closes_today_unless_given_a_date(api):
    org = api.org()
    assert api.deal(org["id"], stage="won")["close_date"] == "2026-12-07"
    assert api.deal(org["id"], stage="lost", close_date="2026-11-02")["close_date"] == "2026-11-02"


def test_expected_revenue_and_late(api):
    org = api.org()
    deal = api.deal(org["id"], value_cents=48_500_00, stage="proposal", close_date="2026-12-01")
    assert deal["expected_cents"] == 24_250_00
    assert deal["late"] is True
    won = api.deal(org["id"], stage="won", close_date="2026-12-01")
    assert won["expected_cents"] == 0 and won["late"] is False


def test_patch_with_a_stage_change_writes_one_entry(api):
    deal = api.deal(api.org()["id"], stage="proposal")
    updated = api.patch(f"/api/deals/{deal['id']}", stage="negotiation")
    assert updated["probability"] == 75
    [entry] = stage_changes(api, deal["id"])
    assert entry["description"] == "Moved from Proposal to Negotiation"
    assert (entry["from_stage"], entry["to_stage"]) == ("proposal", "negotiation")
    assert entry["deal_name"] == "Renewal"


def test_patch_without_a_stage_change_writes_none(api):
    deal = api.deal(api.org()["id"])
    api.patch(f"/api/deals/{deal['id']}", name="Bigger renewal", value_cents=5)
    api.patch(f"/api/deals/{deal['id']}", stage="new")
    assert stage_changes(api, deal["id"]) == []


def test_probability_typed_with_the_stage_wins(api):
    deal = api.deal(api.org()["id"])
    assert api.patch(f"/api/deals/{deal['id']}", stage="proposal", probability=60)["probability"] == 60


def test_hand_set_probability_kept_until_the_stage_changes(api):
    deal = api.deal(api.org()["id"])
    api.patch(f"/api/deals/{deal['id']}", probability=40)
    assert api.patch(f"/api/deals/{deal['id']}", name="Renamed")["probability"] == 40
    assert api.patch(f"/api/deals/{deal['id']}", stage="qualified")["probability"] == 25


def test_won_sets_close_date_to_today_and_moving_back_keeps_it(api):
    deal = api.deal(api.org()["id"], stage="negotiation", close_date="2027-01-31")
    won = api.patch(f"/api/deals/{deal['id']}", stage="won")
    assert (won["close_date"], won["probability"]) == ("2026-12-07", 100)
    edited = api.patch(f"/api/deals/{deal['id']}", close_date="2026-12-05")
    assert edited["close_date"] == "2026-12-05"
    back = api.patch(f"/api/deals/{deal['id']}", stage="negotiation")
    assert back["close_date"] == "2026-12-05"
    assert back["late"] is True


def test_delete_impact_and_delete_unlinks_activities(api):
    deal = api.deal(api.org()["id"])
    api.patch(f"/api/deals/{deal['id']}", stage="qualified")
    note = api.activity(deal_id=deal["id"])
    assert api.get(f"/api/deals/{deal['id']}/delete-impact") == {"name": "Renewal", "activities": 2}
    api.delete(f"/api/deals/{deal['id']}")
    assert api.client.get(f"/api/deals/{deal['id']}").status_code == 404
    recent = api.get("/api/dashboard")["recent_activity"]
    assert {a["id"] for a in recent} >= {note["id"]}
    assert all(a["orphaned"] and a["subject_name"] == "Renewal" for a in recent)


def test_delete_closes_the_gap_in_its_column(api):
    org = api.org()
    ids = [api.deal(org["id"], name=f"D{i}")["id"] for i in range(3)]
    api.delete(f"/api/deals/{ids[1]}")
    positions = sorted(d["position"] for d in api.get("/api/deals"))
    assert positions == [0, 1]


def test_missing_is_404(api):
    assert api.client.get("/api/deals/999").status_code == 404
    assert api.client.patch("/api/deals/999", json={"name": "X"}).status_code == 404
