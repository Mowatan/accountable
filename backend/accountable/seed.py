"""Sample data, so every screen looks alive the first time the app starts.

The data is the same on every run apart from the dates, which are worked out from today.
`python -m accountable.seed` replaces everything in the database with fresh sample data.
"""

import random
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from sqlalchemy import Engine, func, insert, select, update

from accountable import clock, db, rules

RANDOM_SEED = 2026

# Made-up companies. The .example domain is reserved, so no link points at a real site.
ORGANIZATIONS = [
    ("Halden Manufacturing", "Manufacturing", "halden", "Makes precision parts for agricultural machinery. Two plants."),
    ("Brightpath Health", "Healthcare", "brightpath", "Regional clinic group, 14 sites. Buying through procurement."),
    ("Kestrel Foods", "Food and drink", "kestrelfoods", "Wholesale bakery supplier. Seasonal peaks before the holidays."),
    ("Lumenwell Studios", "Media", "lumenwell", "Video production studio. Small team, quick decisions."),
    ("Orchard Lane Retail", "Retail", "orchardlane", "32 stores across the Midwest. Replacing their tills next year."),
    ("Fernhill Savings", "Financial services", "fernhill", "Community bank. Long approval cycles, compliance-led."),
    ("Saltmarsh Energy", "Energy", "saltmarsh", "Solar installer with field crews in three states."),
    ("Copperline Legal", "Legal", "copperline", "Mid-size law firm. Partners sign off on anything over US$20k."),
    ("Ridgeway Freight", "Logistics", "ridgeway", "Trucking and warehousing. Existing customer since last year."),
    ("Greenfield Learning Trust", "Education", "greenfieldtrust", "Runs nine schools. Budget year starts in July."),
    ("Sablewood Hotels", "Hospitality", "sablewood", "Boutique hotel group, six properties."),
    ("Quillfeather Software", "Software", "quillfeather", "B2B software company, fast-growing. Wants to move quickly."),
]

FIRST_NAMES = [
    "Sam", "Priya", "Ana", "Tom", "Jo", "Leah", "Omar", "Marcus", "Dana", "Ruth", "Ivan", "Mei", "Nadia", "Ben",
    "Grace", "Hugo", "Aisha", "Felix", "Rosa", "Daniel", "Yuki", "Elena", "Kwame", "Chloe", "Rahul", "Sofia",
    "Liam", "Hannah", "Mateo", "Zara", "Owen", "Ingrid", "Tariq", "Clara", "Jonah", "Amara", "Viktor", "Lena",
]
LAST_NAMES = [
    "Okafor", "Raman", "Lima", "Becker", "Park", "Grant", "Haddad", "Lee", "Whitfield", "Mensah", "Petrov", "Chen",
    "Rossi", "Carter", "Lindqvist", "Moreau", "Bello", "Novak", "Alvarez", "Brennan", "Tanaka", "Sousa", "Asante",
    "Dubois", "Mehta", "Romano", "Walsh", "Fischer", "Ortega", "Khan", "Hughes", "Berg", "Aziz", "Hoffmann",
]
JOB_TITLES = [
    "Operations Director", "Head of Procurement", "CFO", "IT Manager", "Office Manager", "Chief Operating Officer",
    "Finance Manager", "Head of Sales", "Facilities Manager", "Managing Partner", "Project Lead", "CEO",
]

DEAL_NAMES = [
    "ERP integration", "Patient portal", "Supplier onboarding", "Content library", "POS rollout", "Compliance reporting",
    "Field service app", "Document workflow", "Annual contract", "Staff training", "Booking engine", "Analytics suite",
    "Support plan", "Data migration", "Fleet tracking pilot", "Licence renewal", "Inventory sync", "Customer portal",
    "Security review", "Onboarding package", "Mobile app", "Reporting upgrade", "Scheduling module", "Payroll link",
    "Warehouse scanners", "Loyalty programme", "Contract renewal", "Team expansion", "API access", "Premium support",
]

NOTE_TEXTS = [
    "Budget confirmed for next quarter",
    "Prefers email over phone calls",
    "Decision expected after the board meeting",
    "Using a competitor today, contract ends in spring",
    "Asked for references from the same industry",
    "Legal review needed before signing",
    "New finance lead starting next month",
    "Happy with the pilot so far",
]
CALL_TEXTS = [
    "Agreed payment terms, legal to review",
    "Demo went well, wants a pilot",
    "Walked through pricing tiers",
    "Discussed timeline for rollout",
    "Intro call, interested in the reporting features",
    "Answered security questions from their IT team",
    "Negotiated a two-year term",
    "Checked in, no blockers",
]
EMAIL_TEXTS = [
    "Sent the revised scope",
    "Sent the proposal and case studies",
    "Shared the implementation plan",
    "Followed up on the open questions",
    "Sent the contract for signature",
    "Shared pricing options",
    "Sent a thank-you after the meeting",
    "Sent the onboarding checklist",
]
FOLLOW_UP_TEXTS = [
    ("call", "Call about the revised quote"),
    ("email", "Send the training schedule"),
    ("call", "Check in after the demo"),
    ("call", "Contract review call"),
    ("email", "Email pricing options"),
    ("call", "Intro call with the new CFO"),
    ("email", "Send case studies"),
    ("call", "Confirm the pilot start date"),
    ("email", "Chase the signed order form"),
    ("note", "Prepare the renewal proposal"),
    ("call", "Book the onsite visit"),
    ("email", "Send the security questionnaire"),
]

# Days from today for follow-ups that aren't done: overdue, upcoming (within 7 days) and later.
OVERDUE_DAYS = [-1, -3, -5, -6]
UPCOMING_DAYS = [0, 1, 3, 5, 7]
SCHEDULED_DAYS = [12, 20, 30]


@dataclass
class SeedDeal:
    id: int
    name: str
    stage: str
    contact_id: int | None
    start: datetime
    end: datetime


def _days_in_month(d: date) -> int:
    return (rules.month_start(d, -1) - d.replace(day=1)).days


def _at(d: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(d, time(hour, minute))


def seed(engine: Engine) -> None:
    rng = random.Random(RANDOM_SEED)
    now = clock.now()
    today = now.date()

    with engine.begin() as conn:
        # Organizations
        org_ids = []
        for name, industry, slug, notes in ORGANIZATIONS:
            org_ids.append(
                conn.execute(
                    insert(db.organizations).values(
                        name=name, industry=industry, website=f"https://www.{slug}.example", notes=notes
                    )
                ).inserted_primary_key[0]
            )

        # Contacts: three per organization, plus four leads with no organization yet.
        firsts, lasts = FIRST_NAMES[:], LAST_NAMES[:]
        rng.shuffle(firsts)
        rng.shuffle(lasts)
        contacts_by_org: dict[int | None, list[int]] = {}
        contact_names: dict[int, str] = {}
        statuses = ["customer", "qualified", "lead"]
        plan = [(i, statuses[n]) for i in range(len(org_ids)) for n in range(3)] + [(None, "lead")] * 4
        for n, (org_index, status) in enumerate(plan):
            name = f"{firsts[n % len(firsts)]} {lasts[n % len(lasts)]}"
            org_id = org_ids[org_index] if org_index is not None else None
            domain = ORGANIZATIONS[org_index][2] if org_index is not None else "mail"
            email = f"{name.split()[0].lower()}.{name.split()[1].lower()}@{domain}.example"
            cid = conn.execute(
                insert(db.contacts).values(
                    name=name,
                    email=email,
                    phone=f"+1 555-01{n:02d}",
                    job_title=rng.choice(JOB_TITLES),
                    organization_id=org_id,
                    status=status,
                )
            ).inserted_primary_key[0]
            contacts_by_org.setdefault(org_id, []).append(cid)
            contact_names[cid] = name

        # Deals: 12 won (one in each of the last 12 months), 6 lost, 12 open (3 per stage, 3 of them late).
        # Won deals grow steadily over the year, so revenue reads as a gentle trend rather than noise,
        # and the month in progress is smaller, as a month that has only just started would be.
        deal_specs: list[tuple[str, date, int]] = []
        for months_back in range(11, -1, -1):
            month = rules.month_start(today, months_back)
            last_day = today.day if months_back == 0 else _days_in_month(month)
            if months_back == 0:
                dollars = rng.randrange(18_000, 30_000, 500)
            else:
                dollars = 38_000 + (11 - months_back) * 2_500 + rng.randrange(-6_000, 6_000, 500)
            deal_specs.append(("won", month.replace(day=rng.randint(1, last_day)), dollars))
        for months_back in (10, 8, 6, 4, 2, 1):
            month = rules.month_start(today, months_back)
            deal_specs.append(("lost", month.replace(day=rng.randint(1, _days_in_month(month))), rng.randrange(8_000, 96_000, 500)))
        late_offsets = {"qualified": 5, "proposal": 9, "negotiation": 3}
        for stage in rules.OPEN_STAGES:
            for k in range(3):
                if k == 0 and stage in late_offsets:
                    close = today - timedelta(days=late_offsets[stage])
                else:
                    close = today + timedelta(days=rng.randint(6, 88))
                deal_specs.append((stage, close, rng.randrange(8_000, 96_000, 500)))

        names = DEAL_NAMES[:]
        rng.shuffle(names)
        positions = dict.fromkeys(rules.STAGE_ORDER, 0)
        seed_deals: list[SeedDeal] = []
        history: list[dict] = []
        for n, (stage, close, dollars) in enumerate(deal_specs):
            org_index = n % len(org_ids)
            org_id = org_ids[org_index]
            org_contacts = contacts_by_org[org_id]
            contact_id = org_contacts[0] if stage == "won" else rng.choice(org_contacts)
            name = names[n]
            value_cents = dollars * 100
            deal_id = conn.execute(
                insert(db.deals).values(
                    name=name,
                    organization_id=org_id,
                    contact_id=contact_id,
                    stage=stage,
                    value_cents=value_cents,
                    probability=rules.STAGE_PROBABILITY[stage],
                    close_date=close,
                    position=positions[stage],
                )
            ).inserted_primary_key[0]
            positions[stage] += 1

            # Stage-change history that leads to the deal's current stage.
            if stage == "won":
                path = ["new", "qualified", "proposal", "negotiation", "won"]
                end = min(_at(close, 15), now - timedelta(minutes=30))
                start = end - timedelta(days=rng.randint(30, 90))
            elif stage == "lost":
                furthest = rng.randint(0, 3)
                path = list(rules.OPEN_STAGES[: furthest + 1]) + ["lost"]
                end = _at(close, 16)
                start = end - timedelta(days=rng.randint(20, 70))
            else:
                path = list(rules.OPEN_STAGES[: rules.OPEN_STAGES.index(stage) + 1])
                end = now - timedelta(hours=rng.randint(4, 30 * 24))
                start = end - timedelta(days=rng.randint(10, 60))
            steps = len(path) - 1
            for i in range(steps):
                when = start + (end - start) * (i + 1) / steps
                history.append(
                    {
                        "type": "stage_change",
                        "deal_id": deal_id,
                        "contact_id": None,
                        "subject_name": name,
                        "follow_up_date": None,
                        "done": False,
                        "description": rules.stage_change_text(path[i], path[i + 1]),
                        "occurred_at": when.replace(microsecond=0, second=0),
                        "from_stage": path[i],
                        "to_stage": path[i + 1],
                    }
                )
            window_end = end if stage in rules.CLOSED_STAGES else now
            seed_deals.append(SeedDeal(deal_id, name, stage, contact_id, start, window_end))

        # The Won and Lost columns show the most recently closed deals on top.
        for stage in rules.CLOSED_STAGES:
            newest_first = select(db.deals.c.id).where(db.deals.c.stage == stage).order_by(db.deals.c.close_date.desc())
            for position, deal_id in enumerate(conn.execute(newest_first).scalars().all()):
                conn.execute(update(db.deals).where(db.deals.c.id == deal_id).values(position=position))

        # The newest stage change happened this morning, so recent activity feels current.
        latest = next(d for d in seed_deals if d.stage == "negotiation")
        for entry in reversed(history):
            if entry["deal_id"] == latest.id:
                entry["occurred_at"] = (now - timedelta(hours=3)).replace(second=0)
                break

        # Notes, calls and emails: 80 in all, spread over the last 12 months and busier recently.
        activities: list[dict] = []
        open_deals = [d for d in seed_deals if d.stage in rules.OPEN_STAGES]
        lead_contacts = [cid for cid, in conn.execute(select(db.contacts.c.id).where(db.contacts.c.status == "lead"))]

        follow_up_days = OVERDUE_DAYS + UPCOMING_DAYS + SCHEDULED_DAYS
        for i, days in enumerate(follow_up_days):
            kind, text = FOLLOW_UP_TEXTS[i % len(FOLLOW_UP_TEXTS)]
            due = today + timedelta(days=days)
            occurred = min(_at(due - timedelta(days=rng.randint(7, 14)), rng.randint(9, 17)), now - timedelta(hours=1))
            if i % 4 == 3:
                cid = lead_contacts[i % len(lead_contacts)]
                activities.append(_activity(kind, text, occurred, contact_id=cid, name=contact_names[cid], follow_up=due))
            else:
                deal = open_deals[i % len(open_deals)]
                activities.append(
                    _activity(kind, text, occurred, deal=deal, contact_id=deal.contact_id, follow_up=due)
                )

        texts = {"note": NOTE_TEXTS, "call": CALL_TEXTS, "email": EMAIL_TEXTS}
        all_contacts = list(contact_names)
        while len(activities) < 80:
            n = len(activities)
            kind = rng.choice(["note", "call", "call", "email", "email"])
            text = rng.choice(texts[kind])
            # Two today, then a spread that thins out over the year.
            if n < 14:
                hours_ago = 2 if n == 12 else 26 if n == 13 else rng.randint(30, 24 * 6)
                occurred = now - timedelta(hours=hours_ago)
            else:
                occurred = now - timedelta(days=min(360, int(rng.expovariate(1 / 90)) + 1), hours=rng.randint(0, 8))
            occurred = occurred.replace(second=0, microsecond=0)
            in_window = [d for d in seed_deals if d.start <= occurred <= d.end]
            done_follow_up = rng.random() < 0.2 and occurred < now - timedelta(days=10)
            follow_up = (occurred + timedelta(days=rng.randint(2, 7))).date() if done_follow_up else None
            if in_window and rng.random() < 0.65:
                deal = rng.choice(in_window)
                activities.append(
                    _activity(kind, text, occurred, deal=deal, contact_id=deal.contact_id, follow_up=follow_up, done=done_follow_up)
                )
            else:
                cid = rng.choice(all_contacts)
                activities.append(
                    _activity(kind, text, occurred, contact_id=cid, name=contact_names[cid], follow_up=follow_up, done=done_follow_up)
                )

        conn.execute(insert(db.activities), [*history, *activities])


def _activity(kind, text, occurred, *, deal=None, contact_id=None, name=None, follow_up=None, done=False) -> dict:
    return {
        "type": kind,
        "deal_id": deal.id if deal else None,
        "contact_id": contact_id,
        "subject_name": deal.name if deal else name,
        "description": text,
        "occurred_at": occurred,
        "follow_up_date": follow_up,
        "done": done,
        "from_stage": None,
        "to_stage": None,
    }


def reset(engine: Engine | None = None) -> None:
    """Drop every table, create them again and fill them with sample data."""
    engine = engine or db.get_engine()
    db.drop_tables(engine)
    db.create_tables(engine)
    seed(engine)


def seed_if_empty(engine: Engine) -> bool:
    with engine.connect() as conn:
        empty = conn.execute(select(func.count()).select_from(db.organizations)).scalar() == 0
    if empty:
        seed(engine)
    return empty


if __name__ == "__main__":
    reset()
    print(f"Done. The database now holds fresh sample data: {db.database_path()}")
