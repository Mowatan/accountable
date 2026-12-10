from fastapi import APIRouter, Response
from sqlalchemy import func, insert, select, update

from accountable import queries as q
from accountable.routers.deps import Conn
from accountable.schemas import ContactCreate, ContactIn

router = APIRouter(prefix="/contacts", tags=["contacts"])
orgs, contacts, deals, activities = q.orgs, q.contacts, q.deals, q.activities


def _check_organization(conn, values: dict) -> None:
    org_id = values.get("organization_id")
    if org_id is not None and not q.exists(conn, orgs, org_id):
        raise q.field_error("organization_id", "Choose an organization from the list")


@router.get("")
def list_contacts(conn: Conn) -> list[dict]:
    return [r._asdict() for r in conn.execute(q.contact_select().order_by(contacts.c.name))]


@router.post("", status_code=201)
def create_contact(body: ContactCreate, conn: Conn) -> dict:
    values = body.model_dump()
    _check_organization(conn, values)
    new_id = conn.execute(insert(contacts).values(**values).returning(contacts.c.id)).scalar_one()
    return q.get_contact(conn, new_id)


@router.get("/{contact_id}")
def get_contact(contact_id: int, conn: Conn) -> dict:
    contact = q.get_contact(conn, contact_id)
    contact["deals"] = q.list_deals(conn, deals.c.contact_id == contact_id)
    contact["timeline"] = q.contact_timeline(conn, contact_id)
    return contact


@router.patch("/{contact_id}")
def update_contact(contact_id: int, body: ContactIn, conn: Conn) -> dict:
    q.get_contact(conn, contact_id)
    values = body.model_dump(exclude_unset=True)
    if "name" in values and values["name"] is None:
        raise q.field_error("name", "Enter a name")
    if "status" in values and values["status"] is None:
        raise q.field_error("status", "Choose one of the options")
    _check_organization(conn, values)
    if values:
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**values))
    return q.get_contact(conn, contact_id)


@router.get("/{contact_id}/delete-impact")
def delete_impact(contact_id: int, conn: Conn) -> dict:
    contact = q.get_contact(conn, contact_id)
    count = lambda stmt: conn.execute(select(func.count()).select_from(stmt.subquery())).scalar()
    return {
        "name": contact["name"],
        "activities": count(select(activities.c.id).where(activities.c.contact_id == contact_id)),
        "deals": count(select(deals.c.id).where(deals.c.contact_id == contact_id)),
    }


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Conn) -> Response:
    contact = q.get_contact(conn, contact_id)
    # Activities and deals are kept, and ON DELETE SET NULL unlinks them. Activities that were only
    # about this contact keep its name, so they still read well once unlinked.
    conn.execute(
        update(activities)
        .where(activities.c.contact_id == contact_id, activities.c.deal_id.is_(None))
        .values(subject_name=contact["name"])
    )
    conn.execute(contacts.delete().where(contacts.c.id == contact_id))
    return Response(status_code=204)
