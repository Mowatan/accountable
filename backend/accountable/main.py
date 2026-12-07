"""The FastAPI app. Every route lives under /api."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from accountable import db, seed
from accountable.routers import activities, contacts, dashboard, deals, organizations
from accountable.schemas import MODEL_ERROR_FIELDS, TYPE_MESSAGES


@asynccontextmanager
async def lifespan(_app: FastAPI):
    engine = db.get_engine()
    db.create_tables(engine)
    seed.seed_if_empty(engine)
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """Errors as [{field, msg}] in plain words, so each form shows them under the right field."""
    errors = []
    for err in exc.errors():
        loc = [part for part in err["loc"] if part != "body"]
        if err["type"] == "value_error":
            msg = str(err["ctx"]["error"]) if "ctx" in err else err["msg"].removeprefix("Value error, ")
        else:
            msg = TYPE_MESSAGES.get(err["type"], err["msg"])
        field = str(loc[0]) if loc else MODEL_ERROR_FIELDS.get(msg, "form")
        errors.append({"field": field, "msg": msg})
    return JSONResponse(status_code=422, content={"detail": errors})


api = APIRouter(prefix="/api")


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


for module in (organizations, contacts, deals, activities, dashboard):
    api.include_router(module.router)
app.include_router(api)
