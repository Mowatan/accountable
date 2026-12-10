"""Request and response models.

Validation messages are written for people, since the forms show them under the field as they are.
"""

import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, field_validator, model_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s.]+$")
HOST_RE = re.compile(r"^https?://[^\s/.]+(\.[^\s/.]+)+(/\S*)?$", re.IGNORECASE)


def _clean(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


def _required_name(value: str | None) -> str:
    value = _clean(value)
    if not value:
        raise ValueError("Enter a name")
    if len(value) > 200:
        raise ValueError("Keep the name under 200 characters")
    return value


def _email(value: str | None) -> str | None:
    value = _clean(value)
    if value and not EMAIL_RE.match(value):
        raise ValueError("Enter an email like name@company.com")
    return value


def _website(value: str | None) -> str | None:
    value = _clean(value)
    if not value:
        return None
    if not re.match(r"^https?://", value, re.IGNORECASE):
        value = "https://" + value
    if not HOST_RE.match(value):
        raise ValueError("Enter a web address like www.company.com")
    return value


class Strict(BaseModel):
    # Request bodies are read-only once parsed.
    model_config = ConfigDict(extra="forbid", frozen=True)


# ---------- organizations ----------


class OrganizationIn(Strict):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def _check_name(cls, v: str | None) -> str:
        return _required_name(v)

    @field_validator("website")
    @classmethod
    def _check_website(cls, v: str | None) -> str | None:
        return _website(v)

    @field_validator("industry", "notes")
    @classmethod
    def _check_optional(cls, v: str | None) -> str | None:
        return _clean(v)


class OrganizationCreate(OrganizationIn):
    name: str


# ---------- contacts ----------


class ContactIn(Strict):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: Status | None = None

    @field_validator("name")
    @classmethod
    def _check_name(cls, v: str | None) -> str:
        return _required_name(v)

    @field_validator("email")
    @classmethod
    def _check_email(cls, v: str | None) -> str | None:
        return _email(v)

    @field_validator("phone", "job_title")
    @classmethod
    def _check_optional(cls, v: str | None) -> str | None:
        return _clean(v)


class ContactCreate(ContactIn):
    name: str
    status: Status = "lead"


# ---------- deals ----------


class DealIn(Strict):
    name: str | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value_cents: int | None = None
    probability: int | None = None
    close_date: date | None = None

    @field_validator("name")
    @classmethod
    def _check_name(cls, v: str | None) -> str:
        return _required_name(v)

    @field_validator("value_cents")
    @classmethod
    def _value(cls, v: int | None) -> int | None:
        if v is not None and v < 0:
            raise ValueError("Enter a value of zero or more")
        return v

    @field_validator("probability")
    @classmethod
    def _probability(cls, v: int | None) -> int | None:
        if v is not None and not 0 <= v <= 100:
            raise ValueError("Enter a whole number from 0 to 100")
        return v


class DealCreate(DealIn):
    name: str
    stage: Stage = "new"
    value_cents: int = 0


class DealMove(Strict):
    stage: Stage
    index: int

    @field_validator("index")
    @classmethod
    def _index(cls, v: int) -> int:
        if v < 0:
            raise ValueError("The position can't be negative")
        return v


# ---------- activities ----------


class ActivityIn(Strict):
    type: ActivityType | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None

    @field_validator("description")
    @classmethod
    def _description(cls, v: str | None) -> str:
        v = _clean(v)
        if not v:
            raise ValueError("Enter a description")
        return v


class ActivityCreate(ActivityIn):
    type: ActivityType
    description: str

    @model_validator(mode="after")
    def _linked(self):
        if self.contact_id is None and self.deal_id is None:
            raise ValueError("Choose a contact or a deal")
        return self


# Friendly messages for Pydantic's own error types, keyed by error type.
TYPE_MESSAGES = {
    "missing": "This is required",
    "literal_error": "Choose one of the options",
    "int_parsing": "Enter a whole number",
    "int_from_float": "Enter a whole number",
    "int_type": "Enter a whole number",
    "date_parsing": "Enter a date",
    "date_from_datetime_parsing": "Enter a date",
    "date_type": "Enter a date",
    "datetime_parsing": "Enter a date and time",
    "datetime_from_date_parsing": "Enter a date and time",
    "datetime_type": "Enter a date and time",
    "bool_parsing": "Choose yes or no",
    "extra_forbidden": "This field isn't allowed",
    "string_type": "Enter some text",
}

# Which field a whole-form message belongs under.
MODEL_ERROR_FIELDS = {"Choose a contact or a deal": "contact_id"}
