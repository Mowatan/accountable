from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import Connection, insert, update

from accountable import clock
from accountable import queries as q
from accountable.routers.deps import Conn
from accountable.schemas import ActivityCreate, ActivityIn

router = APIRouter(prefix="/activities", tags=["activities"])
contacts, deals, activities = q.contacts, q.deals, q.activities


def _subject_name(conn: Connection, values: dict) -> str | None:
    """The name an activity is about, kept so it still reads well if that record is deleted."""
    if values.get("deal_id") is not None:
        return q.get_deal(conn, values["deal_id"])["name"]
    if values.get("contact_id") is not None:
        return q.get_contact(conn, values["contact_id"])["name"]
    return None


def _check_links(conn: Connection, values: dict) -> None:
    if values.get("contact_id") is not None and not q.exists(conn, contacts, values["contact_id"]):
        raise q.field_error("contact_id", "Choose a contact from the list")
    if values.get("deal_id") is not None and not q.exists(conn, deals, values["deal_id"]):
        raise q.field_error("deal_id", "Choose a deal from the list")


def _editable(conn: Connection, activity_id: int) -> dict:
    activity = q.get_activity(conn, activity_id)
    if activity["type"] == "stage_change":
        raise HTTPException(status_code=403, detail="Stage changes are written by the app and can't be changed")
    return activity


@router.post("", status_code=201)
def create_activity(body: ActivityCreate, conn: Conn) -> dict:
    values = body.model_dump()
    _check_links(conn, values)
    values["occurred_at"] = values["occurred_at"] or clock.now()
    values["done"] = bool(values["done"])
    values["subject_name"] = _subject_name(conn, values)
    new_id = conn.execute(insert(activities).values(**values).returning(activities.c.id)).scalar_one()
    return q.get_activity(conn, new_id)


@router.patch("/{activity_id}")
def update_activity(activity_id: int, body: ActivityIn, conn: Conn) -> dict:
    activity = _editable(conn, activity_id)
    sent = body.model_dump(exclude_unset=True)
    required = {"type": "Choose one of the options", "occurred_at": "Enter a date and time", "done": "Choose yes or no"}
    for field, message in required.items():
        if field in sent and sent[field] is None:
            raise q.field_error(field, message)
    links_changed = "contact_id" in sent or "deal_id" in sent
    merged = {**activity, **sent}
    if links_changed and merged["contact_id"] is None and merged["deal_id"] is None:
        raise q.field_error("contact_id", "Choose a contact or a deal")
    _check_links(conn, sent)
    if links_changed:
        sent["subject_name"] = _subject_name(conn, merged)
    if sent:
        conn.execute(update(activities).where(activities.c.id == activity_id).values(**sent))
    return q.get_activity(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn) -> Response:
    _editable(conn, activity_id)
    conn.execute(activities.delete().where(activities.c.id == activity_id))
    return Response(status_code=204)
