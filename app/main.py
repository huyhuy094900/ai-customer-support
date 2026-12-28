import secrets
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from psycopg import OperationalError
from fastapi.staticfiles import StaticFiles
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, ConfigDict, Field

from app import db
from app.config import settings
from app.poller import poll_once

app = FastAPI(title="AI customer support")
security = HTTPBasic(auto_error=False)


@app.exception_handler(OperationalError)
async def database_error(request, exc: OperationalError) -> JSONResponse:
    detail = "Không thể kết nối cơ sở dữ liệu. Vui lòng thử lại sau."
    if "EADDRNOTALLOWED" in str(exc):
        detail = "Supabase đang chặn IP của máy chạy API. Kiểm tra Network Restrictions rồi thử lại."
    return JSONResponse(status_code=503, content={"detail": detail})


def require_login(credentials: HTTPBasicCredentials | None = Depends(security)) -> None:
    if not (
        credentials and settings.dashboard_password
        and secrets.compare_digest(credentials.username.encode(), settings.dashboard_username.encode())
        and secrets.compare_digest(credentials.password.encode(), settings.dashboard_password.encode())
    ):
        raise HTTPException(401, "Wrong username or password")


api = APIRouter(prefix="/api", dependencies=[Depends(require_login)])


@api.get("/login")
def login() -> dict:
    return {"ok": True}


api.get("/events")(db.list_events)
api.get("/tickets")(db.list_tickets)
api.get("/tickets/{ticket_id}/messages")(db.list_messages)
api.get("/knowledge-base")(db.list_knowledge_base)


class EntryUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=500)
    content: str = Field(min_length=1, max_length=100_000)


@api.put("/knowledge-base/{entry_id}")
def update_entry(entry_id: int, update: EntryUpdate) -> dict:
    try:
        entry = db.update_knowledge_base_entry(entry_id, update.title, update.content)
    except UniqueViolation as exc:
        raise HTTPException(409, "Title already exists in this section") from exc
    if entry is None:
        raise HTTPException(404, "Entry not found")
    return entry


@api.post("/poll")
def poll() -> dict:
    return {"messages": poll_once()}


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


app.include_router(api)
dashboard = Path(__file__).resolve().parents[1] / "dashboard" / "dist"
if dashboard.is_dir():
    app.mount("/", StaticFiles(directory=dashboard, html=True), name="dashboard")
