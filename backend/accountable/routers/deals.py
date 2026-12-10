from fastapi import APIRouter, Response
from sqlalchemy import Connection, func, insert, select, update

from accountable import clock, rules
from accountable import queries as q
from accountable.routers.deps import Conn
from accountable.schemas import DealCreate, DealIn, DealMove

router = APIRouter(prefix="/deals", tags=["deals"])
orgs, contacts, deals, activities = q.orgs, q.contacts, q.deals, q.activities


def _check_links(conn: Connection, values: dict) -> None:
    org_id = values.get("organization_id")
    if org_id is None:
        raise q.field_error("organization_id", "Choose an organization")
    if not q.exists(conn, orgs, org_id):
        raise q.field_error("organization_id", "Choose an organization from the list")
    contact_id = values.get("contact_id")
    if contact_id is not None and not q.exists(conn, contacts, contact_id):
        raise q.field_error("contact_id", "Choose a contact from the list")


def _column_ids(conn: Connection, stage: str, *, without: int | None = None) -> list[int]:
    stmt = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [i for i in conn.execute(stmt).scalars() if i != without]


def _renumber(conn: Connection, ids: list[int]) -> None:
    """Positions become 0..n-1 in the order given."""
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def _write_stage_change(conn: Connection, deal: dict, from_stage: str, to_stage: str) -> None:
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal["id"],
            subject_name=deal["name"],
            description=rules.stage_change_text(from_stage, to_stage),
            occurred_at=clock.now(),
            from_stage=from_stage,
            to_stage=to_stage,
        )
    )


def _place(conn: Connection, deal: dict, stage: str, index: int, sent: dict) -> None:
    """Put the deal at `index` in `stage`'s column, applying the stage rules if the stage changes."""
    old_stage = deal["stage"]
    values = {"stage": stage, **rules.stage_change_updates(old_stage, stage, sent, clock.today())}
    conn.execute(update(deals).where(deals.c.id == deal["id"]).values(**values))
    target = _column_ids(conn, stage, without=deal["id"])
    target.insert(min(index, len(target)), deal["id"])
    _renumber(conn, target)
    if stage != old_stage:
        _renumber(conn, _column_ids(conn, old_stage))
        _write_stage_change(conn, deal, old_stage, stage)


@router.get("")
def list_deals(conn: Conn) -> list[dict]:
    return q.list_deals(conn)


@router.post("", status_code=201)
def create_deal(body: DealCreate, conn: Conn) -> dict:
    values = body.model_dump()
    _check_links(conn, values)
    if values["probability"] is None:
        values["probability"] = rules.STAGE_PROBABILITY[values["stage"]]
    if values["stage"] in rules.CLOSED_STAGES and values["close_date"] is None:
        values["close_date"] = clock.today()
    # A new deal goes to the top of its column.
    column = _column_ids(conn, values["stage"])
    new_id = conn.execute(insert(deals).values(**values, position=0).returning(deals.c.id)).scalar_one()
    _renumber(conn, [new_id, *column])
    return q.get_deal(conn, new_id)


@router.get("/{deal_id}")
def get_deal(deal_id: int, conn: Conn) -> dict:
    deal = q.get_deal(conn, deal_id)
    deal["timeline"] = q.list_activities(conn, activities.c.deal_id == deal_id)
    return deal


@router.patch("/{deal_id}")
def update_deal(deal_id: int, body: DealIn, conn: Conn) -> dict:
    deal = q.get_deal(conn, deal_id)
    sent = body.model_dump(exclude_unset=True)
    if "name" in sent and sent["name"] is None:
        raise q.field_error("name", "Enter a name")
    for field in ("stage", "value_cents", "probability"):
        if field in sent and sent[field] is None:
            raise q.field_error(field, "This is required")
    _check_links(conn, {**deal, **sent})
    new_stage = sent.pop("stage", deal["stage"])
    if sent:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**sent))
    if new_stage != deal["stage"]:
        # A change of stage from the form or the stepper puts the deal at the top of its new column.
        _place(conn, {**deal, **sent}, new_stage, 0, sent)
    return q.get_deal(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: DealMove, conn: Conn) -> list[dict]:
    """Drop a deal at `index` in `stage`'s column. Returns every deal, so the board can redraw."""
    deal = q.get_deal(conn, deal_id)
    _place(conn, deal, body.stage, body.index, sent={})
    return q.list_deals(conn)


@router.get("/{deal_id}/delete-impact")
def delete_impact(deal_id: int, conn: Conn) -> dict:
    deal = q.get_deal(conn, deal_id)
    count = conn.execute(select(func.count()).where(activities.c.deal_id == deal_id)).scalar()
    return {"name": deal["name"], "activities": count}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Conn) -> Response:
    deal = q.get_deal(conn, deal_id)
    # Activities are kept and unlinked by ON DELETE SET NULL, and keep the deal's name.
    conn.execute(update(activities).where(activities.c.deal_id == deal_id).values(subject_name=deal["name"]))
    conn.execute(deals.delete().where(deals.c.id == deal_id))
    _renumber(conn, _column_ids(conn, deal["stage"]))
    return Response(status_code=204)
