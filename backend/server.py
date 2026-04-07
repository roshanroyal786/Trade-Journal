from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import csv
import io
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, UploadFile, File, Query
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from bson import ObjectId
import bcrypt
import jwt
import requests

# ============================================================
# Configuration
# ============================================================
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "forgejournal"
storage_key = None
JWT_ALGORITHM = "HS256"

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = FastAPI(title="ForgeJournal API")
api_router = APIRouter(prefix="/api")

# ============================================================
# Pip Value Library
# ============================================================
PIP_VALUES = {
    "EUR/USD": {"pip_size": 0.0001, "pip_value": 10.0},
    "GBP/USD": {"pip_size": 0.0001, "pip_value": 10.0},
    "AUD/USD": {"pip_size": 0.0001, "pip_value": 10.0},
    "NZD/USD": {"pip_size": 0.0001, "pip_value": 10.0},
    "USD/CHF": {"pip_size": 0.0001, "pip_value": 10.0},
    "USD/CAD": {"pip_size": 0.0001, "pip_value": 10.0},
    "EUR/GBP": {"pip_size": 0.0001, "pip_value": 10.0},
    "EUR/AUD": {"pip_size": 0.0001, "pip_value": 10.0},
    "GBP/AUD": {"pip_size": 0.0001, "pip_value": 10.0},
    "AUD/CAD": {"pip_size": 0.0001, "pip_value": 10.0},
    "USD/JPY": {"pip_size": 0.01, "pip_value": 6.67},
    "EUR/JPY": {"pip_size": 0.01, "pip_value": 6.67},
    "GBP/JPY": {"pip_size": 0.01, "pip_value": 6.67},
    "AUD/JPY": {"pip_size": 0.01, "pip_value": 6.67},
    "CAD/JPY": {"pip_size": 0.01, "pip_value": 6.67},
    "CHF/JPY": {"pip_size": 0.01, "pip_value": 6.67},
    "XAU/USD": {"pip_size": 0.01, "pip_value": 1.0},
    "XAG/USD": {"pip_size": 0.001, "pip_value": 5.0},
    "NQ": {"pip_size": 0.25, "pip_value": 5.0},
    "ES": {"pip_size": 0.25, "pip_value": 12.50},
    "CL": {"pip_size": 0.01, "pip_value": 10.0},
    "GC": {"pip_size": 0.1, "pip_value": 10.0},
    "BTC/USD": {"pip_size": 1.0, "pip_value": 1.0},
    "ETH/USD": {"pip_size": 0.01, "pip_value": 1.0},
}

# ============================================================
# Password Hashing
# ============================================================
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

# ============================================================
# JWT
# ============================================================
def get_jwt_secret():
    return os.environ["JWT_SECRET"]

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(hours=1), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============================================================
# Object Storage
# ============================================================
def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key

def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120
    )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str):
    key = init_storage()
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

# ============================================================
# Trade Calculations
# ============================================================
def calculate_trade_metrics(trade_data: dict) -> dict:
    instrument = trade_data.get("instrument", "")
    pip_info = PIP_VALUES.get(instrument, {"pip_size": 0.0001, "pip_value": 10.0})

    entry = float(trade_data.get("entry_price", 0) or 0)
    exit_p = float(trade_data.get("exit_price", 0) or 0)
    sl = float(trade_data.get("stop_loss", 0) or 0)
    lot_size = float(trade_data.get("lot_size", 0) or 0)
    direction = 1 if trade_data.get("direction") == "Long" else -1
    commission = float(trade_data.get("commission", 0) or 0)

    if pip_info["pip_size"] == 0:
        return {"pips": 0, "dollar_pnl": 0, "net_pnl": 0, "risk_reward": None}

    pips = round((exit_p - entry) / pip_info["pip_size"] * direction, 1)
    dollar_pnl = round(pips * pip_info["pip_value"] * lot_size, 2)
    net_pnl = round(dollar_pnl - commission, 2)

    risk_reward = None
    if sl and sl != entry:
        risk_pips = abs(entry - sl) / pip_info["pip_size"]
        reward_pips = abs(exit_p - entry) / pip_info["pip_size"]
        if risk_pips > 0:
            risk_reward = round(reward_pips / risk_pips, 2)

    return {"pips": pips, "dollar_pnl": dollar_pnl, "net_pnl": net_pnl, "risk_reward": risk_reward}

# ============================================================
# Pydantic Models
# ============================================================
class UserRegister(BaseModel):
    email: str
    password: str
    name: str

class UserLogin(BaseModel):
    email: str
    password: str

# ============================================================
# Auth Routes
# ============================================================
@api_router.post("/auth/register")
async def register(data: UserRegister, response: Response):
    email = data.email.strip().lower()
    if not email or not data.password or len(data.password) < 6:
        raise HTTPException(status_code=400, detail="Email and password (min 6 chars) required")
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    hashed = hash_password(data.password)
    user_doc = {
        "email": email, "password_hash": hashed, "name": data.name,
        "role": "user", "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    response.set_cookie(key="access_token", value=access, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return {"id": user_id, "email": email, "name": data.name, "role": "user"}

@api_router.post("/auth/login")
async def login(data: UserLogin, request: Request, response: Response):
    email = data.email.strip().lower()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    attempts = await db.login_attempts.find_one({"identifier": identifier})
    if attempts and attempts.get("count", 0) >= 5:
        last = attempts.get("last_attempt")
        if last:
            if isinstance(last, str):
                last = datetime.fromisoformat(last)
            if datetime.now(timezone.utc) - last < timedelta(minutes=15):
                raise HTTPException(status_code=429, detail="Too many attempts. Try again in 15 minutes.")
            else:
                await db.login_attempts.delete_one({"identifier": identifier})
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"count": 1}, "$set": {"last_attempt": datetime.now(timezone.utc).isoformat()}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")
    await db.login_attempts.delete_one({"identifier": identifier})
    user_id = str(user["_id"])
    access = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    response.set_cookie(key="access_token", value=access, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return {"id": user_id, "email": email, "name": user.get("name", ""), "role": user.get("role", "user")}

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out"}

@api_router.get("/auth/me")
async def get_me(request: Request):
    return await get_current_user(request)

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user_id = str(user["_id"])
        access = create_access_token(user_id, user["email"])
        response.set_cookie(key="access_token", value=access, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
        return {"message": "Token refreshed"}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# ============================================================
# Settings Routes
# ============================================================
DEFAULT_SETTINGS = {
    "starting_capital": 10000,
    "current_balance": 10000,
    "broker_name": "",
    "account_type": "Demo",
    "account_currency": "USD",
    "leverage": "1:100",
    "default_risk_percent": 1.0,
    "overtrading_threshold": 10,
    "preferred_instruments": ["EUR/USD", "GBP/USD", "USD/JPY", "XAU/USD", "NQ", "ES"],
    "custom_strategy_tags": ["SMC Break of Structure", "VWAP Reclaim", "Supply/Demand", "ICT Silver Bullet"],
    "timezone": "UTC",
    "theme": "dark"
}

@api_router.get("/settings")
async def get_settings(request: Request):
    user = await get_current_user(request)
    settings = await db.settings.find_one({"user_id": user["_id"]}, {"_id": 0})
    if not settings:
        return {**DEFAULT_SETTINGS, "user_id": user["_id"]}
    return settings

@api_router.put("/settings")
async def update_settings(request: Request):
    user = await get_current_user(request)
    body = await request.json()
    body["user_id"] = user["_id"]
    body["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.settings.update_one({"user_id": user["_id"]}, {"$set": body}, upsert=True)
    settings = await db.settings.find_one({"user_id": user["_id"]}, {"_id": 0})
    return settings

# ============================================================
# Trade Routes
# ============================================================
@api_router.post("/trades")
async def create_trade(request: Request):
    user = await get_current_user(request)
    body = await request.json()
    metrics = calculate_trade_metrics(body)
    count = await db.trades.count_documents({"user_id": user["_id"]})
    trade = {
        "id": str(uuid.uuid4()),
        "trade_number": count + 1,
        "user_id": user["_id"],
        "date_entry": body.get("date_entry", ""),
        "date_exit": body.get("date_exit", ""),
        "session": body.get("session", ""),
        "instrument": body.get("instrument", ""),
        "asset_class": body.get("asset_class", ""),
        "direction": body.get("direction", ""),
        "lot_size": float(body.get("lot_size", 0) or 0),
        "entry_price": float(body.get("entry_price", 0) or 0),
        "stop_loss": float(body.get("stop_loss", 0) or 0),
        "take_profits": body.get("take_profits", []),
        "exit_price": float(body.get("exit_price", 0) or 0),
        "commission": float(body.get("commission", 0) or 0),
        "pips": metrics["pips"],
        "dollar_pnl": metrics["dollar_pnl"],
        "net_pnl": metrics["net_pnl"],
        "risk_reward": metrics["risk_reward"],
        "trade_type": body.get("trade_type", ""),
        "strategy_tags": body.get("strategy_tags", []),
        "setup_type": body.get("setup_type", ""),
        "timeframe": body.get("timeframe", ""),
        "result": body.get("result", ""),
        "quality_rating": int(body.get("quality_rating", 0) or 0),
        "followed_plan": body.get("followed_plan", ""),
        "pre_emotion": body.get("pre_emotion", ""),
        "post_emotion": body.get("post_emotion", ""),
        "physical_state": body.get("physical_state", ""),
        "mindset_score": int(body.get("mindset_score", 0) or 0),
        "mistakes": body.get("mistakes", []),
        "pre_trade_notes": body.get("pre_trade_notes", ""),
        "in_trade_notes": body.get("in_trade_notes", ""),
        "post_trade_notes": body.get("post_trade_notes", ""),
        "screenshots": [],
        "is_archived": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    await db.trades.insert_one(trade)
    trade.pop("_id", None)
    return trade

@api_router.get("/trades")
async def list_trades(
    request: Request,
    start_date: Optional[str] = None, end_date: Optional[str] = None,
    instrument: Optional[str] = None, result: Optional[str] = None,
    strategy: Optional[str] = None, session: Optional[str] = None,
    emotion: Optional[str] = None, archived: bool = False,
    page: int = 1, limit: int = 50
):
    user = await get_current_user(request)
    query = {"user_id": user["_id"], "is_archived": archived}
    if start_date:
        query.setdefault("date_entry", {})
        query["date_entry"]["$gte"] = start_date
    if end_date:
        query.setdefault("date_entry", {})
        query["date_entry"]["$lte"] = end_date + "T23:59:59"
    if instrument:
        query["instrument"] = instrument
    if result:
        query["result"] = result
    if strategy:
        query["strategy_tags"] = strategy
    if session:
        query["session"] = session
    if emotion:
        query["pre_emotion"] = emotion
    total = await db.trades.count_documents(query)
    trades = await db.trades.find(query, {"_id": 0}).sort("date_entry", -1).skip((page - 1) * limit).limit(limit).to_list(limit)
    return {"trades": trades, "total": total, "page": page, "limit": limit}

@api_router.get("/trades/{trade_id}")
async def get_trade(trade_id: str, request: Request):
    user = await get_current_user(request)
    trade = await db.trades.find_one({"id": trade_id, "user_id": user["_id"]}, {"_id": 0})
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    return trade

@api_router.put("/trades/{trade_id}")
async def update_trade(trade_id: str, request: Request):
    user = await get_current_user(request)
    body = await request.json()
    existing = await db.trades.find_one({"id": trade_id, "user_id": user["_id"]})
    if not existing:
        raise HTTPException(status_code=404, detail="Trade not found")
    merged = {**existing, **body}
    metrics = calculate_trade_metrics(merged)
    body["pips"] = metrics["pips"]
    body["dollar_pnl"] = metrics["dollar_pnl"]
    body["net_pnl"] = metrics["net_pnl"]
    body["risk_reward"] = metrics["risk_reward"]
    body["updated_at"] = datetime.now(timezone.utc).isoformat()
    body.pop("_id", None)
    await db.trades.update_one({"id": trade_id, "user_id": user["_id"]}, {"$set": body})
    trade = await db.trades.find_one({"id": trade_id, "user_id": user["_id"]}, {"_id": 0})
    return trade

@api_router.put("/trades/{trade_id}/archive")
async def archive_trade(trade_id: str, request: Request):
    user = await get_current_user(request)
    r = await db.trades.update_one(
        {"id": trade_id, "user_id": user["_id"]},
        {"$set": {"is_archived": True, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    if r.modified_count == 0:
        raise HTTPException(status_code=404, detail="Trade not found")
    return {"message": "Trade archived"}

# ============================================================
# Screenshot Routes
# ============================================================
@api_router.post("/trades/{trade_id}/screenshots")
async def upload_screenshot(
    trade_id: str, request: Request,
    file: UploadFile = File(...),
    label: str = Query("Custom"),
    annotation: str = Query("")
):
    user = await get_current_user(request)
    trade = await db.trades.find_one({"id": trade_id, "user_id": user["_id"]})
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    screenshots = trade.get("screenshots", [])
    if len(screenshots) >= 6:
        raise HTTPException(status_code=400, detail="Maximum 6 screenshots per trade")
    allowed = {"image/png", "image/jpeg", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, WEBP allowed")
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")
    ext = file.filename.split(".")[-1] if file.filename and "." in file.filename else "png"
    path = f"{APP_NAME}/screenshots/{user['_id']}/{uuid.uuid4()}.{ext}"
    try:
        result = put_object(path, data, file.content_type)
    except Exception as e:
        logger.error(f"Upload failed: {e}")
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")
    screenshot = {
        "id": str(uuid.uuid4()), "storage_path": result["path"],
        "label": label, "annotation": annotation,
        "original_filename": file.filename, "content_type": file.content_type,
        "size": len(data), "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.trades.update_one(
        {"id": trade_id, "user_id": user["_id"]},
        {"$push": {"screenshots": screenshot}}
    )
    return screenshot

@api_router.get("/files/{file_path:path}")
async def download_file(file_path: str, request: Request, auth: Optional[str] = None):
    token = request.cookies.get("access_token")
    if not token and auth:
        token = auth
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        data, content_type = get_object(file_path)
        return Response(content=data, media_type=content_type)
    except Exception:
        raise HTTPException(status_code=404, detail="File not found")

# ============================================================
# Analytics Routes
# ============================================================
@api_router.get("/analytics/summary")
async def get_analytics_summary(
    request: Request, period: str = "all",
    start_date: Optional[str] = None, end_date: Optional[str] = None
):
    user = await get_current_user(request)
    query = {"user_id": user["_id"], "is_archived": False}
    now = datetime.now(timezone.utc)
    if period == "today":
        query["date_entry"] = {"$gte": now.strftime("%Y-%m-%d"), "$lte": now.strftime("%Y-%m-%d") + "T23:59:59"}
    elif period == "week":
        ws = (now - timedelta(days=now.weekday())).strftime("%Y-%m-%d")
        query["date_entry"] = {"$gte": ws}
    elif period == "month":
        query["date_entry"] = {"$gte": now.strftime("%Y-%m-01")}
    elif period == "year":
        query["date_entry"] = {"$gte": now.strftime("%Y-01-01")}
    elif period == "custom" and start_date and end_date:
        query["date_entry"] = {"$gte": start_date, "$lte": end_date + "T23:59:59"}
    trades = await db.trades.find(query, {"_id": 0}).to_list(100000)
    empty = {
        "total_trades": 0, "wins": 0, "losses": 0, "breakeven": 0,
        "win_rate": 0, "total_pnl": 0, "total_pips": 0,
        "largest_win": 0, "largest_loss": 0, "avg_rr_winners": 0, "avg_rr": 0,
        "profit_factor": 0, "expectancy": 0,
        "max_consecutive_wins": 0, "max_consecutive_losses": 0,
        "max_drawdown": 0, "best_instrument": None, "worst_instrument": None,
        "most_used_strategy": None, "avg_mindset_score": 0, "emotion_summary": {},
        "trades_by_day": {}
    }
    if not trades:
        return empty
    total = len(trades)
    wins = sum(1 for t in trades if t.get("result") == "Win")
    losses = sum(1 for t in trades if t.get("result") == "Loss")
    be = total - wins - losses
    win_rate = round(wins / total * 100, 1) if total else 0
    pnls = [t.get("net_pnl", 0) or 0 for t in trades]
    total_pnl = round(sum(pnls), 2)
    total_pips = round(sum(t.get("pips", 0) or 0 for t in trades), 1)
    largest_win = round(max(pnls), 2) if pnls else 0
    loss_pnls = [p for p in pnls if p < 0]
    largest_loss = round(min(loss_pnls), 2) if loss_pnls else 0
    w_rrs = [t.get("risk_reward") for t in trades if t.get("result") == "Win" and t.get("risk_reward")]
    avg_rr_w = round(sum(w_rrs) / len(w_rrs), 2) if w_rrs else 0
    all_rrs = [t.get("risk_reward") for t in trades if t.get("risk_reward")]
    avg_rr = round(sum(all_rrs) / len(all_rrs), 2) if all_rrs else 0
    gp = sum(p for p in pnls if p > 0)
    gl = abs(sum(p for p in pnls if p < 0))
    pf = round(gp / gl, 2) if gl > 0 else (999 if gp > 0 else 0)
    avg_win = gp / wins if wins else 0
    avg_loss = gl / losses if losses else 0
    expectancy = round((win_rate / 100 * avg_win) - ((100 - win_rate) / 100 * avg_loss), 2)
    mcw = mcl = cw = cl = 0
    for t in sorted(trades, key=lambda x: x.get("date_entry", "")):
        if t.get("result") == "Win":
            cw += 1; cl = 0
        elif t.get("result") == "Loss":
            cl += 1; cw = 0
        else:
            cw = 0; cl = 0
        mcw = max(mcw, cw); mcl = max(mcl, cl)
    equity = peak = mdd = 0
    for t in sorted(trades, key=lambda x: x.get("date_entry", "")):
        equity += t.get("net_pnl", 0) or 0
        peak = max(peak, equity)
        mdd = max(mdd, peak - equity)
    ip = {}
    for t in trades:
        i = t.get("instrument", "Unknown")
        ip[i] = ip.get(i, 0) + (t.get("net_pnl", 0) or 0)
    bi = max(ip, key=ip.get) if ip else None
    wi = min(ip, key=ip.get) if ip else None
    sc = {}
    for t in trades:
        for s in t.get("strategy_tags", []):
            sc[s] = sc.get(s, 0) + 1
    ms = max(sc, key=sc.get) if sc else None
    mscores = [t.get("mindset_score") for t in trades if t.get("mindset_score")]
    am = round(sum(mscores) / len(mscores), 1) if mscores else 0
    emo = {}
    for t in trades:
        e = t.get("pre_emotion", "")
        if e:
            emo[e] = emo.get(e, 0) + 1
    tbd = {}
    for t in trades:
        d = (t.get("date_entry", "") or "")[:10]
        if d:
            tbd[d] = tbd.get(d, 0) + 1
    return {
        "total_trades": total, "wins": wins, "losses": losses, "breakeven": be,
        "win_rate": win_rate, "total_pnl": total_pnl, "total_pips": total_pips,
        "largest_win": largest_win, "largest_loss": largest_loss,
        "avg_rr_winners": avg_rr_w, "avg_rr": avg_rr,
        "profit_factor": pf, "expectancy": expectancy,
        "max_consecutive_wins": mcw, "max_consecutive_losses": mcl,
        "max_drawdown": round(mdd, 2),
        "best_instrument": bi, "worst_instrument": wi,
        "most_used_strategy": ms, "avg_mindset_score": am,
        "emotion_summary": emo, "trades_by_day": tbd
    }

@api_router.get("/analytics/daily-pnl")
async def get_daily_pnl(request: Request, days: int = 30):
    user = await get_current_user(request)
    start = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")
    trades = await db.trades.find(
        {"user_id": user["_id"], "is_archived": False, "date_entry": {"$gte": start}},
        {"_id": 0, "date_entry": 1, "net_pnl": 1, "result": 1}
    ).to_list(100000)
    daily = {}
    for t in trades:
        d = (t.get("date_entry", "") or "")[:10]
        if not d:
            continue
        if d not in daily:
            daily[d] = {"date": d, "pnl": 0, "trades": 0, "wins": 0, "losses": 0}
        daily[d]["pnl"] = round(daily[d]["pnl"] + (t.get("net_pnl", 0) or 0), 2)
        daily[d]["trades"] += 1
        if t.get("result") == "Win":
            daily[d]["wins"] += 1
        elif t.get("result") == "Loss":
            daily[d]["losses"] += 1
    return sorted(daily.values(), key=lambda x: x["date"])

@api_router.get("/analytics/instruments")
async def get_instrument_analytics(request: Request):
    user = await get_current_user(request)
    trades = await db.trades.find({"user_id": user["_id"], "is_archived": False}, {"_id": 0}).to_list(100000)
    instruments = {}
    for t in trades:
        i = t.get("instrument", "Unknown")
        if i not in instruments:
            instruments[i] = {"instrument": i, "trades": 0, "wins": 0, "losses": 0, "pnl": 0, "rrs": []}
        instruments[i]["trades"] += 1
        instruments[i]["pnl"] = round(instruments[i]["pnl"] + (t.get("net_pnl", 0) or 0), 2)
        if t.get("result") == "Win":
            instruments[i]["wins"] += 1
        elif t.get("result") == "Loss":
            instruments[i]["losses"] += 1
        if t.get("risk_reward"):
            instruments[i]["rrs"].append(t["risk_reward"])
    result = []
    for data in instruments.values():
        ar = round(sum(data["rrs"]) / len(data["rrs"]), 2) if data["rrs"] else 0
        wr = round(data["wins"] / data["trades"] * 100, 1) if data["trades"] else 0
        result.append({
            "instrument": data["instrument"], "trades": data["trades"],
            "wins": data["wins"], "losses": data["losses"],
            "win_rate": wr, "pnl": data["pnl"], "avg_rr": ar
        })
    return sorted(result, key=lambda x: x["pnl"], reverse=True)

@api_router.get("/analytics/strategies")
async def get_strategy_analytics(request: Request):
    user = await get_current_user(request)
    trades = await db.trades.find({"user_id": user["_id"], "is_archived": False}, {"_id": 0}).to_list(100000)
    strategies = {}
    for t in trades:
        for s in t.get("strategy_tags", []):
            if s not in strategies:
                strategies[s] = {"strategy": s, "trades": 0, "wins": 0, "losses": 0, "pnl": 0, "rrs": []}
            strategies[s]["trades"] += 1
            strategies[s]["pnl"] = round(strategies[s]["pnl"] + (t.get("net_pnl", 0) or 0), 2)
            if t.get("result") == "Win":
                strategies[s]["wins"] += 1
            elif t.get("result") == "Loss":
                strategies[s]["losses"] += 1
            if t.get("risk_reward"):
                strategies[s]["rrs"].append(t["risk_reward"])
    result = []
    for data in strategies.values():
        ar = round(sum(data["rrs"]) / len(data["rrs"]), 2) if data["rrs"] else 0
        wr = round(data["wins"] / data["trades"] * 100, 1) if data["trades"] else 0
        result.append({
            "strategy": data["strategy"], "trades": data["trades"],
            "wins": data["wins"], "losses": data["losses"],
            "win_rate": wr, "pnl": data["pnl"], "avg_rr": ar
        })
    return sorted(result, key=lambda x: x["win_rate"], reverse=True)

@api_router.get("/analytics/psychology")
async def get_psychology_analytics(request: Request):
    user = await get_current_user(request)
    trades = await db.trades.find({"user_id": user["_id"], "is_archived": False}, {"_id": 0}).to_list(100000)
    wm = [t.get("mindset_score") for t in trades if t.get("result") == "Win" and t.get("mindset_score")]
    lm = [t.get("mindset_score") for t in trades if t.get("result") == "Loss" and t.get("mindset_score")]
    er = {}
    for t in trades:
        e = t.get("pre_emotion", "")
        if e:
            if e not in er:
                er[e] = {"emotion": e, "total": 0, "wins": 0, "losses": 0, "pnl": 0}
            er[e]["total"] += 1
            er[e]["pnl"] = round(er[e]["pnl"] + (t.get("net_pnl", 0) or 0), 2)
            if t.get("result") == "Win":
                er[e]["wins"] += 1
            elif t.get("result") == "Loss":
                er[e]["losses"] += 1
    for v in er.values():
        v["win_rate"] = round(v["wins"] / v["total"] * 100, 1) if v["total"] else 0
    mc = {}
    for t in trades:
        for m in t.get("mistakes", []):
            mc[m] = mc.get(m, 0) + 1
    return {
        "avg_mindset_winning": round(sum(wm) / len(wm), 1) if wm else 0,
        "avg_mindset_losing": round(sum(lm) / len(lm), 1) if lm else 0,
        "emotion_correlation": list(er.values()),
        "mistake_frequency": mc
    }

# ============================================================
# Export Routes
# ============================================================
@api_router.get("/export/csv")
async def export_csv(request: Request):
    user = await get_current_user(request)
    trades = await db.trades.find(
        {"user_id": user["_id"], "is_archived": False}, {"_id": 0}
    ).sort("date_entry", -1).to_list(100000)
    output = io.StringIO()
    writer = csv.writer(output)
    headers = [
        "Trade #", "Date Entry", "Date Exit", "Session", "Instrument", "Asset Class",
        "Direction", "Lot Size", "Entry Price", "Exit Price", "Stop Loss",
        "Take Profits", "Pips", "Dollar P&L", "Commission", "Net P&L",
        "R:R", "Result", "Trade Type", "Strategy Tags", "Setup Type", "Timeframe",
        "Quality Rating", "Followed Plan", "Pre-Emotion", "Post-Emotion",
        "Physical State", "Mindset Score", "Mistakes",
        "Pre-Trade Notes", "In-Trade Notes", "Post-Trade Notes"
    ]
    writer.writerow(headers)
    for t in trades:
        writer.writerow([
            t.get("trade_number", ""), t.get("date_entry", ""), t.get("date_exit", ""),
            t.get("session", ""), t.get("instrument", ""), t.get("asset_class", ""),
            t.get("direction", ""), t.get("lot_size", ""), t.get("entry_price", ""),
            t.get("exit_price", ""), t.get("stop_loss", ""),
            "|".join(str(tp) for tp in t.get("take_profits", [])),
            t.get("pips", ""), t.get("dollar_pnl", ""), t.get("commission", ""),
            t.get("net_pnl", ""), t.get("risk_reward", ""), t.get("result", ""),
            t.get("trade_type", ""), "|".join(t.get("strategy_tags", [])),
            t.get("setup_type", ""), t.get("timeframe", ""),
            t.get("quality_rating", ""), t.get("followed_plan", ""),
            t.get("pre_emotion", ""), t.get("post_emotion", ""),
            t.get("physical_state", ""), t.get("mindset_score", ""),
            "|".join(t.get("mistakes", [])),
            t.get("pre_trade_notes", ""), t.get("in_trade_notes", ""),
            t.get("post_trade_notes", "")
        ])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=forgejournal_{datetime.now().strftime('%Y%m%d')}.csv"}
    )

@api_router.get("/export/pdf")
async def export_pdf(request: Request):
    user = await get_current_user(request)
    trades = await db.trades.find(
        {"user_id": user["_id"], "is_archived": False}, {"_id": 0}
    ).sort("date_entry", -1).to_list(100000)
    from fpdf import FPDF
    pdf = FPDF()
    pdf.add_page('L')
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, "ForgeJournal Trade Report", ln=True)
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(0, 8, f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", ln=True)
    pdf.cell(0, 8, f"Total Trades: {len(trades)}", ln=True)
    pdf.ln(5)
    pdf.set_font("Helvetica", "B", 7)
    cols = ["#", "Date", "Pair", "Dir", "Lots", "Entry", "Exit", "Pips", "P&L", "Net", "R:R", "Result"]
    widths = [10, 25, 22, 12, 14, 24, 24, 16, 22, 22, 14, 18]
    for i, c in enumerate(cols):
        pdf.cell(widths[i], 7, c, border=1)
    pdf.ln()
    pdf.set_font("Helvetica", "", 6)
    for t in trades:
        row = [
            str(t.get("trade_number", "")), str(t.get("date_entry", ""))[:10],
            str(t.get("instrument", "")), str(t.get("direction", ""))[:1],
            str(t.get("lot_size", "")), str(t.get("entry_price", "")),
            str(t.get("exit_price", "")), str(t.get("pips", "")),
            str(t.get("dollar_pnl", "")), str(t.get("net_pnl", "")),
            str(t.get("risk_reward", "") or ""), str(t.get("result", ""))
        ]
        for i, cell in enumerate(row):
            pdf.cell(widths[i], 6, cell[:15], border=1)
        pdf.ln()
        if pdf.get_y() > 180:
            pdf.add_page('L')
    pdf_bytes = pdf.output()
    return Response(
        content=bytes(pdf_bytes), media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=forgejournal_{datetime.now().strftime('%Y%m%d')}.pdf"}
    )

# ============================================================
# Utility Routes
# ============================================================
@api_router.get("/")
async def root():
    return {"message": "ForgeJournal API", "status": "ok"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

@api_router.get("/pip-values")
async def get_pip_values():
    return PIP_VALUES

# ============================================================
# Startup / Shutdown
# ============================================================
@app.on_event("startup")
async def startup():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@forgejournal.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "ForgeAdmin123!")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "email": admin_email, "password_hash": hash_password(admin_password),
            "name": "Admin", "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info(f"Admin created: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info("Admin password updated")
    await db.users.create_index("email", unique=True)
    await db.trades.create_index([("user_id", 1), ("date_entry", -1)])
    await db.trades.create_index([("user_id", 1), ("is_archived", 1)])
    await db.login_attempts.create_index("identifier")
    try:
        init_storage()
        logger.info("Object storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
    import pathlib
    pathlib.Path("/app/memory").mkdir(exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"# Test Credentials\n\n## Admin Account\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: admin\n\n## Auth Endpoints\n- POST /api/auth/register\n- POST /api/auth/login\n- POST /api/auth/logout\n- GET /api/auth/me\n- POST /api/auth/refresh\n")
    logger.info("ForgeJournal startup complete")

@app.on_event("shutdown")
async def shutdown():
    client.close()

app.include_router(api_router)

frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
