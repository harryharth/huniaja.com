"""Entry point for hosting the Huniaja API outside Emergent (e.g. on Render).

Start command:  uvicorn render_app:app --host 0.0.0.0 --port $PORT

It wraps server.py without changing it:
  * stubs the private `emergentintegrations` package when it is not installed
    (the chat then answers from the built-in FAQ fallback);
  * stores admin uploads in MongoDB instead of Emergent Object Storage;
  * seeds the Greenpark listings (greenpark_seed.json) into an empty database
    and skips the demo banners;
  * restricts CORS to CORS_ORIGINS (comma separated) when it is set.

Required env: MONGO_URL, ADMIN_EMAIL, ADMIN_PASSWORD.
Optional env: DB_NAME (default "huniaja"), CORS_ORIGINS.
"""
import json
import logging
import os
import secrets
import sys
import types
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).parent
logger = logging.getLogger("render_app")

# --- 1. Stub for the private Emergent SDK ----------------------------------------
try:  # pragma: no cover - only when the real package exists
    import emergentintegrations.llm.chat  # noqa: F401
except Exception:
    class LlmChat:  # noqa: D401 - minimal stand-in
        def __init__(self, *args, **kwargs):
            raise RuntimeError("LLM chat is not available on this host")

    class UserMessage:
        def __init__(self, text: str = ""):
            self.text = text

    _pkg = types.ModuleType("emergentintegrations")
    _llm = types.ModuleType("emergentintegrations.llm")
    _chat = types.ModuleType("emergentintegrations.llm.chat")
    _chat.LlmChat = LlmChat
    _chat.UserMessage = UserMessage
    _pkg.llm = _llm
    _llm.chat = _chat
    sys.modules["emergentintegrations"] = _pkg
    sys.modules["emergentintegrations.llm"] = _llm
    sys.modules["emergentintegrations.llm.chat"] = _chat

# --- 2. Safe defaults before server/admin_routes read the environment ------------
os.environ.setdefault("DB_NAME", "huniaja")
if not os.environ.get("ADMIN_PASSWORD"):
    # Never fall back to the password hard-coded in admin_routes.py.
    os.environ["ADMIN_PASSWORD"] = secrets.token_urlsafe(24)
    logger.warning("ADMIN_PASSWORD is not set: admin login is disabled until it is.")

import admin_routes  # noqa: E402
import seed_data  # noqa: E402
import server  # noqa: E402
from bson.binary import Binary  # noqa: E402
from fastapi import HTTPException  # noqa: E402
from pymongo import MongoClient  # noqa: E402
from starlette.middleware.cors import CORSMiddleware  # noqa: E402

app = server.app


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# --- 3. Uploads stored in MongoDB ------------------------------------------------
_MAX_UPLOAD = 8 * 1024 * 1024
_ALLOWED_TYPES = ("image/", "application/pdf")
_blobs = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]["file_blobs"]


def put_object(path: str, data: bytes, content_type: str) -> dict:
    content_type = (content_type or "").lower()
    if not content_type.startswith(_ALLOWED_TYPES) or "svg" in content_type:
        raise HTTPException(400, "Hanya file gambar (JPG/PNG/WebP) atau PDF")
    if len(data) > _MAX_UPLOAD:
        raise HTTPException(413, "Ukuran file maksimal 8 MB")
    _blobs.replace_one(
        {"path": path},
        {
            "path": path,
            "data": Binary(data),
            "content_type": content_type,
            "size": len(data),
            "created_at": _now_iso(),
        },
        upsert=True,
    )
    return {"path": path, "size": len(data)}


def get_object(path: str) -> tuple:
    doc = _blobs.find_one({"path": path})
    if not doc:
        raise FileNotFoundError(path)
    return bytes(doc["data"]), doc.get("content_type") or "application/octet-stream"


def init_storage(force: bool = False) -> str:
    return "mongodb"


admin_routes.put_object = put_object
admin_routes.get_object = get_object
admin_routes.init_storage = init_storage
server._init_storage = init_storage


# --- 4. Seed data ----------------------------------------------------------------
async def seed_greenpark_properties(db):
    if await db.properties.count_documents({}) > 0:
        return
    path = ROOT / "greenpark_seed.json"
    if not path.exists():
        logger.warning("greenpark_seed.json not found; no properties seeded")
        return
    items = json.loads(path.read_text(encoding="utf-8"))
    now = _now_iso()
    for item in items:
        listed_at = item.pop("listed_at", None)
        item.update(
            views=0,
            likes=0,
            is_deleted=False,
            created_at=listed_at or now,
            updated_at=now,
        )
    if items:
        await db.properties.insert_many(items)
        logger.info("Seeded %d Greenpark properties", len(items))


async def skip_demo_banners(db):
    return


seed_data.seed_properties = seed_greenpark_properties
seed_data.seed_banners = skip_demo_banners


# --- 5. CORS ---------------------------------------------------------------------
_origins = [o.strip().rstrip("/") for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]
if _origins:
    app.user_middleware = [m for m in app.user_middleware if m.cls is not CORSMiddleware]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
