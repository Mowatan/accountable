from fastapi import APIRouter, Response
from sqlalchemy import func, insert, select, update

from accountable import queries as q
from accountable.routers.deps import Conn
from accountable.schemas import OrganizationCreate, OrganizationIn

router = APIRouter(prefix="/organizations", tags=["organizations"])
orgs, contacts, deals = q.orgs, q.contacts, q.deals


@router.get("")
def list_organizations(conn: Conn) -> list[dict]:
    return [r._asdict() for r in conn.execute(q.organization_figures().order_by(orgs.c.name))]


@router.post("", status_code=201)
def create_organization(body: OrganizationCreate, conn: Conn) -> dict:
    new_id = conn.execute(insert(orgs).values(**body.model_dump()).returning(orgs.c.id)).scalar_one()
    return q.get_organization(conn, new_id)


@router.get("/{org_id}")
def get_organization(org_id: int, conn: Conn) -> dict:
    org = q.get_organization(conn, org_id)
    org["contacts"] = [
        r._asdict()
        for r in conn.execute(q.contact_select().where(contacts.c.organization_id == org_id).order_by(contacts.c.name))
    ]
    org["deals"] = q.list_deals(conn, deals.c.organization_id == org_id)
    return org


@router.patch("/{org_id}")
def update_organization(org_id: int, body: OrganizationIn, conn: Conn) -> dict:
    q.get_organization(conn, org_id)
    values = body.model_dump(exclude_unset=True)
    if "name" in values and values["name"] is None:
        raise q.field_error("name", "Enter a name")
    if values:
        conn.execute(update(orgs).where(orgs.c.id == org_id).values(**values))
    return q.get_organization(conn, org_id)


@router.get("/{org_id}/delete-impact")
def delete_impact(org_id: int, conn: Conn) -> dict:
    org = q.get_organization(conn, org_id)
    deal_count = conn.execute(select(func.count()).where(deals.c.organization_id == org_id)).scalar()
    return {"name": org["name"], "contacts": org["contact_count"], "deals": deal_count}


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Conn) -> Response:
    q.get_organization(conn, org_id)
    # Contacts and deals are kept; ON DELETE SET NULL unlinks them.
    conn.execute(orgs.delete().where(orgs.c.id == org_id))
    return Response(status_code=204)
