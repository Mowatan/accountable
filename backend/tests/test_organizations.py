from conftest import errors


def test_create_read_update(api):
    org = api.org(name="  Acme Corp ", website="acme.example", industry="Retail")
    assert org["name"] == "Acme Corp"
    assert org["website"] == "https://acme.example"
    assert api.get(f"/api/organizations/{org['id']}")["industry"] == "Retail"
    updated = api.patch(f"/api/organizations/{org['id']}", notes="Big account")
    assert updated["notes"] == "Big account"
    assert updated["name"] == "Acme Corp"


def test_list_figures(api):
    org = api.org()
    api.contact(organization_id=org["id"])
    api.contact(name="Sam Okafor", organization_id=org["id"])
    api.deal(org["id"], value_cents=100_00)
    api.deal(org["id"], value_cents=250_00, stage="proposal")
    api.deal(org["id"], value_cents=999_00, stage="won")
    [row] = api.get("/api/organizations")
    assert (row["contact_count"], row["open_deal_count"], row["open_pipeline_cents"]) == (2, 2, 350_00)
    detail = api.get(f"/api/organizations/{org['id']}")
    assert detail["won_cents"] == 999_00
    assert len(detail["contacts"]) == 2 and len(detail["deals"]) == 3


def test_name_required(api):
    assert errors(api.client.post("/api/organizations", json={"name": "   "})) == {"name": "Enter a name"}
    assert errors(api.client.post("/api/organizations", json={})) == {"name": "This is required"}
    org = api.org()
    assert errors(api.client.patch(f"/api/organizations/{org['id']}", json={"name": ""})) == {"name": "Enter a name"}


def test_website_must_look_like_a_web_address(api):
    response = api.client.post("/api/organizations", json={"name": "Acme", "website": "not a site"})
    assert errors(response) == {"website": "Enter a web address like www.company.com"}
    assert api.org(website="http://acme.example/about")["website"] == "http://acme.example/about"
    assert api.org(website="")["website"] is None


def test_missing_is_404(api):
    assert api.client.get("/api/organizations/999").status_code == 404
    assert api.client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
    assert api.client.delete("/api/organizations/999").status_code == 404


def test_delete_impact_counts(api):
    org = api.org()
    api.contact(organization_id=org["id"])
    api.deal(org["id"])
    api.deal(org["id"], stage="won")
    assert api.get(f"/api/organizations/{org['id']}/delete-impact") == {"name": "Acme Corp", "contacts": 1, "deals": 2}


def test_delete_keeps_and_unlinks_contacts_and_deals(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], contact_id=contact["id"])
    api.delete(f"/api/organizations/{org['id']}")
    assert api.get(f"/api/contacts/{contact['id']}")["organization_id"] is None
    kept = api.get(f"/api/deals/{deal['id']}")
    assert kept["organization_id"] is None and kept["organization_name"] is None
    assert kept["contact_id"] == contact["id"]


def test_a_deal_without_an_organization_needs_one_to_be_edited(api):
    org = api.org()
    deal = api.deal(org["id"])
    api.delete(f"/api/organizations/{org['id']}")
    response = api.client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"})
    assert errors(response) == {"organization_id": "Choose an organization"}
    other = api.org(name="Other Co")
    renamed = api.patch(f"/api/deals/{deal['id']}", name="Renamed", organization_id=other["id"])
    assert renamed["organization_name"] == "Other Co"
