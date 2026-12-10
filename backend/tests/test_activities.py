from conftest import errors


def test_contact_or_deal_required(api):
    response = api.client.post("/api/activities", json={"type": "call", "description": "Hello"})
    assert errors(response) == {"contact_id": "Choose a contact or a deal"}


def test_type_and_description_required(api):
    contact = api.contact()
    response = api.client.post("/api/activities", json={"contact_id": contact["id"], "description": " "})
    assert errors(response) == {"type": "This is required", "description": "Enter a description"}


def test_stage_change_type_cannot_be_logged(api):
    contact = api.contact()
    response = api.client.post(
        "/api/activities", json={"type": "stage_change", "contact_id": contact["id"], "description": "x"}
    )
    assert errors(response) == {"type": "Choose one of the options"}


def test_occurred_at_defaults_to_now(api):
    activity = api.activity(contact_id=api.contact()["id"])
    assert activity["occurred_at"] == "2026-12-07T09:30:00"
    assert activity["done"] is False


def test_logged_on_a_deal_with_its_contact(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], contact_id=contact["id"])
    activity = api.activity(deal_id=deal["id"], contact_id=contact["id"], type="email")
    assert (activity["deal_name"], activity["contact_name"], activity["organization_name"]) == (
        "Renewal",
        "Jo Park",
        "Acme Corp",
    )
    assert activity["subject_name"] == "Renewal"


def test_follow_up_state(api):
    contact = api.contact()
    overdue = api.activity(contact_id=contact["id"], follow_up_date="2026-12-01")
    upcoming = api.activity(contact_id=contact["id"], follow_up_date="2026-12-10")
    assert overdue["follow_up_state"] == "overdue"
    assert upcoming["follow_up_state"] == "upcoming"


def test_edit_and_mark_done(api):
    activity = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-12-01")
    updated = api.patch(f"/api/activities/{activity['id']}", description="Called back", done=True)
    assert (updated["description"], updated["done"], updated["follow_up_state"]) == ("Called back", True, "done")


def test_edit_cannot_unlink_everything(api):
    activity = api.activity(contact_id=api.contact()["id"])
    response = api.client.patch(f"/api/activities/{activity['id']}", json={"contact_id": None})
    assert errors(response) == {"contact_id": "Choose a contact or a deal"}


def test_delete(api):
    activity = api.activity(contact_id=api.contact()["id"])
    api.delete(f"/api/activities/{activity['id']}")
    assert api.client.delete(f"/api/activities/{activity['id']}").status_code == 404


def test_stage_changes_cannot_be_edited_or_deleted(api):
    deal = api.deal(api.org()["id"])
    api.patch(f"/api/deals/{deal['id']}", stage="won")
    [entry] = api.get(f"/api/deals/{deal['id']}")["timeline"]
    assert api.client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 403
    assert api.client.delete(f"/api/activities/{entry['id']}").status_code == 403


def test_links_must_exist(api):
    response = api.client.post("/api/activities", json={"type": "note", "description": "x", "deal_id": 999})
    assert errors(response) == {"deal_id": "Choose a deal from the list"}
