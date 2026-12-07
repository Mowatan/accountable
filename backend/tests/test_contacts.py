from conftest import errors


def test_new_contacts_start_as_leads(api):
    contact = api.contact(email="jo@acme.example")
    assert contact["status"] == "lead"
    assert api.patch(f"/api/contacts/{contact['id']}", status="customer")["status"] == "customer"


def test_list_shows_organization_name(api):
    org = api.org()
    api.contact(organization_id=org["id"])
    [row] = api.get("/api/contacts")
    assert row["organization_name"] == "Acme Corp"


def test_email_format(api):
    for bad in ("jo", "jo@", "jo@acme", "jo @acme.example"):
        response = api.client.post("/api/contacts", json={"name": "Jo", "email": bad})
        assert errors(response) == {"email": "Enter an email like name@company.com"}, bad


def test_status_must_be_one_of_the_options(api):
    response = api.client.post("/api/contacts", json={"name": "Jo", "status": "friend"})
    assert errors(response) == {"status": "Choose one of the options"}


def test_organization_must_exist(api):
    response = api.client.post("/api/contacts", json={"name": "Jo", "organization_id": 999})
    assert errors(response) == {"organization_id": "Choose an organization from the list"}


def test_timeline_includes_their_deals_newest_first(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], contact_id=contact["id"])
    other = api.deal(org["id"], name="Not theirs")
    api.activity(contact_id=contact["id"], description="First", occurred_at="2026-12-01T10:00:00")
    api.activity(deal_id=deal["id"], description="On their deal", occurred_at="2026-12-03T10:00:00")
    api.activity(deal_id=other["id"], description="On another deal", occurred_at="2026-12-04T10:00:00")
    api.activity(contact_id=contact["id"], description="Latest", occurred_at="2026-12-05T10:00:00")
    timeline = api.get(f"/api/contacts/{contact['id']}")["timeline"]
    assert [a["description"] for a in timeline] == ["Latest", "On their deal", "First"]
    assert timeline[1]["deal_name"] == "Renewal"


def test_delete_impact(api):
    org = api.org()
    contact = api.contact()
    api.deal(org["id"], contact_id=contact["id"])
    api.activity(contact_id=contact["id"])
    assert api.get(f"/api/contacts/{contact['id']}/delete-impact") == {"name": "Jo Park", "activities": 1, "deals": 1}


def test_delete_unlinks_activities_and_deals_and_keeps_the_name(api):
    org = api.org()
    contact = api.contact()
    deal = api.deal(org["id"], contact_id=contact["id"])
    note = api.activity(contact_id=contact["id"], description="Call me back", follow_up_date="2026-12-06")
    api.patch(f"/api/contacts/{contact['id']}", name="Jo Park-Lee")
    api.delete(f"/api/contacts/{contact['id']}")
    assert api.get(f"/api/deals/{deal['id']}")["contact_id"] is None
    dashboard = api.get("/api/dashboard")
    [left] = [a for a in dashboard["recent_activity"] if a["id"] == note["id"]]
    assert left["orphaned"] is True
    assert left["subject_name"] == "Jo Park-Lee"
    assert [a["id"] for a in dashboard["follow_ups"]] == [note["id"]]


def test_missing_is_404(api):
    assert api.client.get("/api/contacts/999").status_code == 404
