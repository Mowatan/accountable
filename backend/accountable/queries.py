"""Reads shared by the routers: one place that says what a deal, contact or activity looks like in the API."""

from datetime import date

from fastapi import HTTPException
from sqlalchemy import Connection, Select, case, func, or_, select

from accountable import clock, db, rules

orgs, contacts, deals, activities = db.organizations, db.contacts, db.deals, db.activities


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{what} not found")


def field_error(field: str, message: str) -> HTTPException:
    """A 422 in the same shape as validation errors, so the form shows it under the field."""
    return HTTPException(status_code=422, detail=[{"field": field, "msg": message}])


def exists(conn: Connection, table, id_: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == id_)).first() is not None


# ---------- deals ----------

deal_org = orgs.alias("deal_org")
deal_contact = contacts.alias("deal_contact")


def deal_select() -> Select:
    return select(
        deals,
        deal_org.c.name.label("organization_name"),
        deal_contact.c.name.label("contact_name"),
    ).select_from(
        deals.outerjoin(deal_org, deals.c.organization_id == deal_org.c.id).outerjoin(
            deal_contact, deals.c.contact_id == deal_contact.c.id
        )
    )


def deal_out(row, today: date | None = None) -> dict:
    today = today or clock.today()
    d = row._asdict()
    d["expected_cents"] = rules.expected_revenue_cents(d["value_cents"], d["stage"], d["probability"])
    d["late"] = rules.is_late(d["stage"], d["close_date"], today)
    return d


def list_deals(conn: Connection, *where) -> list[dict]:
    stmt = deal_select().where(*where).order_by(deals.c.stage, deals.c.position, deals.c.id)
    today = clock.today()
    return [deal_out(r, today) for r in conn.execute(stmt)]


def get_deal(conn: Connection, deal_id: int) -> dict:
    row = conn.execute(deal_select().where(deals.c.id == deal_id)).first()
    if row is None:
        raise not_found("Deal")
    return deal_out(row)


# ---------- contacts ----------


def contact_select() -> Select:
    return select(contacts, orgs.c.name.label("organization_name")).select_from(
        contacts.outerjoin(orgs, contacts.c.organization_id == orgs.c.id)
    )


def get_contact(conn: Connection, contact_id: int) -> dict:
    row = conn.execute(contact_select().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise not_found("Contact")
    return row._asdict()


# ---------- activities ----------

act_contact = contacts.alias("act_contact")
act_deal = deals.alias("act_deal")
contact_org = orgs.alias("contact_org")
act_deal_org = orgs.alias("act_deal_org")


def activity_select() -> Select:
    return select(
        activities,
        act_contact.c.name.label("contact_name"),
        act_deal.c.name.label("deal_name"),
        func.coalesce(act_deal_org.c.name, contact_org.c.name).label("organization_name"),
        func.coalesce(act_deal_org.c.id, contact_org.c.id).label("organization_id"),
    ).select_from(
        activities.outerjoin(act_contact, activities.c.contact_id == act_contact.c.id)
        .outerjoin(contact_org, act_contact.c.organization_id == contact_org.c.id)
        .outerjoin(act_deal, activities.c.deal_id == act_deal.c.id)
        .outerjoin(act_deal_org, act_deal.c.organization_id == act_deal_org.c.id)
    )


def activity_out(row, today: date | None = None) -> dict:
    today = today or clock.today()
    a = row._asdict()
    a["follow_up_state"] = rules.follow_up_state(a["follow_up_date"], a["done"], today)
    # Left behind by a delete: nothing to link to, so it shows the name it was written against.
    a["orphaned"] = a["contact_id"] is None and a["deal_id"] is None
    return a


def newest_first(stmt: Select) -> Select:
    return stmt.order_by(activities.c.occurred_at.desc(), activities.c.id.desc())


def list_activities(conn: Connection, *where, limit: int | None = None) -> list[dict]:
    stmt = newest_first(activity_select().where(*where))
    if limit:
        stmt = stmt.limit(limit)
    today = clock.today()
    return [activity_out(r, today) for r in conn.execute(stmt)]


def get_activity(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(activity_select().where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("Activity")
    return activity_out(row)


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """Activities logged on the contact, plus those on deals where they're the main contact."""
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return list_activities(conn, or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)))


# ---------- organizations ----------


def open_pipeline_cents():
    return func.coalesce(func.sum(case((deals.c.stage.in_(rules.OPEN_STAGES), deals.c.value_cents), else_=0)), 0)


def organization_figures():
    """Per organization: contacts, open deals, open pipeline and revenue won."""
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    deal_figures = (
        select(
            deals.c.organization_id,
            func.count(case((deals.c.stage.in_(rules.OPEN_STAGES), 1))).label("open_deal_count"),
            open_pipeline_cents().label("open_pipeline_cents"),
            func.coalesce(func.sum(case((deals.c.stage == "won", deals.c.value_cents), else_=0)), 0).label("won_cents"),
        )
        .group_by(deals.c.organization_id)
        .subquery()
    )
    return select(
        orgs,
        func.coalesce(contact_counts.c.contact_count, 0).label("contact_count"),
        func.coalesce(deal_figures.c.open_deal_count, 0).label("open_deal_count"),
        func.coalesce(deal_figures.c.open_pipeline_cents, 0).label("open_pipeline_cents"),
        func.coalesce(deal_figures.c.won_cents, 0).label("won_cents"),
    ).select_from(
        orgs.outerjoin(contact_counts, contact_counts.c.organization_id == orgs.c.id).outerjoin(
            deal_figures, deal_figures.c.organization_id == orgs.c.id
        )
    )


def get_organization(conn: Connection, org_id: int) -> dict:
    row = conn.execute(organization_figures().where(orgs.c.id == org_id)).first()
    if row is None:
        raise not_found("Organization")
    return row._asdict()

