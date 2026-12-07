"""One database transaction per request."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection

from accountable import db


def get_conn() -> Iterator[Connection]:
    with db.get_engine().begin() as conn:
        yield conn


Conn = Annotated[Connection, Depends(get_conn)]
