"""Centralized e-NAM / data.gov.in Agricultural Market Service.

Provides complete nationwide commodity mandi rate retrieval with:
- Full multi-page pagination with adaptive page sizing, retries, and timeouts.
- Validation and deduplication of upstream records (never fabricates prices).
- Persistent SQLite + optional Supabase Postgres storage + JSON cache fallback.
- Historical price retention across arrival dates in enam_price_history.
- Automatic background and rate-limited manual synchronization.
- Transparent stale-data / error tracking (never labels cached data as live).
- Cascading metadata (states -> districts -> markets) and accurate crop queries.
"""

import hashlib
import json
import logging
import re
import sqlite3
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

import requests
from app.config import MANDI_API_URL, mandi_request_headers, redact_secrets, settings

logger = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30))
CACHE_DIR = Path(__file__).resolve().parent.parent / "data"
CACHE_FILE = CACHE_DIR / "enam_prices_cache.json"
SQLITE_DB_FILE = CACHE_DIR / "enam_prices.db"

USER_AGENT = "FairFarm-eNAM-Sync/2.0 (+https://fairfarm.vercel.app)"

_STATE_EQUIVALENTS: Dict[str, Set[str]] = {
    "kerala": {"kerala", "keralam"},
    "keralam": {"kerala", "keralam"},
    "orissa": {"orissa", "odisha"},
    "odisha": {"orissa", "odisha"},
    "delhi": {"delhi", "nct of delhi"},
    "nct of delhi": {"delhi", "nct of delhi"},
    "pondicherry": {"pondicherry", "puducherry"},
    "puducherry": {"pondicherry", "puducherry"},
    "chhattisgarh": {"chhattisgarh", "chattisgarh"},
    "chattisgarh": {"chhattisgarh", "chattisgarh"},
    "uttaranchal": {"uttaranchal", "uttarakhand"},
    "uttarakhand": {"uttaranchal", "uttarakhand"},
}

# In-memory centralized store
_CENTRAL_STORE: Dict[str, Any] = {
    "records": [],
    "last_sync_time": None,
    "last_sync_timestamp": 0.0,
    "source_updated_date": None,
    "total_available_api": 0,
    "total_records": 0,
    "total_markets": 0,
    "total_commodities": 0,
    "all_commodities": [],
    "all_states": [],
    "all_districts": [],
    "all_markets": [],
    "all_categories": [],
    "is_syncing": False,
    "sync_error": None,
    "source": "eNAM (data.gov.in)",
}

_STORE_LOCK = threading.RLock()
_DB_LOCK = threading.RLock()
_LAST_BG_SYNC_ATTEMPT_TS = 0.0
_SUPABASE_CLIENT: Any = None

CACHE_TTL_SECONDS = max(300, int(getattr(settings, "ENAM_SYNC_INTERVAL_SECONDS", 3600) or 3600))
MANUAL_SYNC_COOLDOWN_SECONDS = 60
AUTO_SYNC_RETRY_COOLDOWN_SECONDS = 120


def set_supabase_client(client: Any) -> None:
    """Attach the initialized Supabase client for DB persistence."""
    global _SUPABASE_CLIENT
    _SUPABASE_CLIENT = client


def _state_matches(record_state: str, filter_state: str) -> bool:
    """Match state names accurately while handling official OGD/state aliases."""
    r_low = (record_state or "").strip().lower()
    f_low = (filter_state or "").strip().lower()
    if not f_low or f_low == "all":
        return True
    if r_low == f_low:
        return True
    eq = _STATE_EQUIVALENTS.get(f_low)
    return r_low in eq if eq else False


def _infer_category(commodity_name: str) -> str:
    """Infer produce category from commodity name."""
    c = (commodity_name or "").lower()
    if any(
        k in c
        for k in (
            "turmeric", "coriander", "cumin", "cummin", "methi", "pepper", "cardamom",
            "clove", "cinnamon", "nutmeg", "ginger", "garlic", "chilli", "chili",
            "tamarind", "ajwain", "fennel", "fenugreek", "saffron",
        )
    ):
        return "spices"
    if any(
        k in c
        for k in (
            "gram", "chana", "arhar", "tur", "moong", "urad", "masoor", "masur", "pulse",
            "lentil", "cowpea", "lobia", "kulthi", "horse gram", "green gram",
            "black gram", "bengal gram", "red gram", "peas cod", "matar",
        )
    ):
        return "pulses"
    if any(
        k in c
        for k in (
            "soybean", "soyabean", "soya", "mustard", "groundnut", "ground nut", "sunflower",
            "sesame", "sesamum", "til", "castor", "linseed", "safflower", "niger", "copra", "oilseed",
        )
    ):
        return "oilseeds"
    if any(
        k in c
        for k in (
            "wheat", "rice", "paddy", "maize", "bajra", "jowar", "ragi",
            "barley", "grain", "millet", "corn", "sorghum", "oats",
        )
    ):
        return "grains"
    if any(
        k in c
        for k in (
            "apple", "banana", "mango", "orange", "grape", "papaya",
            "pomegranate", "lemon", "lime", "guava", "watermelon", "water melon", "muskmelon",
            "pineapple", "pine apple", "sapota", "chikoo", "amla", "jackfruit", "pear",
            "plum", "peach", "litchi", "custard", "fig", "ber", "mosambi",
            "kinnow", "sweet lime", "coconut", "tender coconut", "strawberry",
        )
    ):
        return "fruits"
    if any(
        k in c
        for k in (
            "tomato", "onion", "potato", "brinjal", "cabbage", "cauliflower",
            "gourd", "cucumber", "cucumbar", "carrot", "radish", "raddish", "pea", "beans",
            "okra", "bhindi", "ladies finger", "capsicum", "drumstick", "yam", "spinach",
            "amaranthus", "beetroot", "pumpkin", "tinda", "turnip", "colacasia",
            "arbi", "knool", "chow", "avare", "cluster", "sponge", "ridge",
            "snake", "ashgourd", "parwal", "pointed", "coriander leaves",
            "mint", "curry leaves", "squash",
        )
    ):
        return "vegetables"
    return "other"


def _parse_price(value: Any) -> float:
    """Safely parse numeric price value; returns 0.0 if missing/invalid."""
    if value is None or value == "":
        return 0.0
    try:
        num = float(str(value).replace(",", "").strip())
        return num if num > 0 else 0.0
    except (TypeError, ValueError):
        return 0.0


def _parse_arrival_date_iso(arrival_date: str) -> Optional[str]:
    """Convert DD/MM/YYYY or YYYY-MM-DD arrival date into ISO YYYY-MM-DD."""
    s = (arrival_date or "").strip()
    if not s or s == "Unavailable":
        return None
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


# data.gov.in only publishes the current day's arrivals. Early in the day (and on
# Sundays/holidays) only a handful of mandis have reported, so replacing the store
# with each sync would wipe whole states. Instead keep the newest price per mandi
# and crop, and drop prices older than this many days.
PRICE_RETENTION_DAYS = 7


def _price_identity(rec: dict) -> Tuple[str, ...]:
    return tuple(
        str(rec.get(k) or "").strip().lower()
        for k in ("commodity", "variety", "grade", "market_name", "district", "state")
    )


def _merge_with_previous(new_records: List[dict], previous: List[dict]) -> List[dict]:
    """Merge a fresh sync with earlier records, keeping the latest price per mandi+crop."""
    latest: Dict[Tuple[str, ...], dict] = {}
    # Previous first so that fresh records win when dates are equal
    for rec in list(previous or []) + list(new_records or []):
        if not isinstance(rec, dict):
            continue
        ident = _price_identity(rec)
        cur = latest.get(ident)
        if cur is None or (rec.get("arrival_date_iso") or "") >= (cur.get("arrival_date_iso") or ""):
            latest[ident] = rec

    dates = [r.get("arrival_date_iso") for r in latest.values() if r.get("arrival_date_iso")]
    if dates:
        newest = datetime.strptime(max(dates), "%Y-%m-%d")
        cutoff = (newest - timedelta(days=PRICE_RETENTION_DAYS)).strftime("%Y-%m-%d")
        merged = [
            r for r in latest.values()
            if not r.get("arrival_date_iso") or r["arrival_date_iso"] >= cutoff
        ]
    else:
        merged = list(latest.values())
    return merged


def _build_record_key(
    commodity: str, market: str, state: str, variety: str, grade: str, arrival_date: str
) -> str:
    """Create canonical deduplication key for an e-NAM mandi price record."""
    parts = [
        commodity.strip().lower(),
        market.strip().lower(),
        state.strip().lower(),
        (variety or "Standard").strip().lower(),
        (grade or "FAQ").strip().lower(),
        (arrival_date or "").strip(),
    ]
    return "|".join(parts)


def _format_record(
    row: dict,
    synced_iso: Optional[str] = None,
    source_updated_date: Optional[str] = None,
) -> Optional[dict]:
    """Validate and transform a raw data.gov.in record into normalized FairFarm eNAM format."""
    commodity = (row.get("commodity") or "").strip()
    market = (row.get("market") or row.get("market_name") or "").strip()
    state = (row.get("state") or "").strip()
    district = (row.get("district") or "").strip()
    variety = (row.get("variety") or "Standard").strip()
    grade = (row.get("grade") or "FAQ").strip()
    arrival_date = (row.get("arrival_date") or "").strip()

    if not commodity or not market:
        return None

    min_q = _parse_price(row.get("min_price") if "min_price_quintal" not in row else row.get("min_price_quintal"))
    max_q = _parse_price(row.get("max_price") if "max_price_quintal" not in row else row.get("max_price_quintal"))
    modal_q = _parse_price(row.get("modal_price") if "modal_price_quintal" not in row else row.get("modal_price_quintal"))

    # Reject completely empty / zero-price records rather than inventing prices
    if min_q <= 0 and max_q <= 0 and modal_q <= 0:
        return None

    # eNAM/Agmarknet prices are reported per Quintal (100 kg)
    modal_kg = round(modal_q / 100.0, 2) if modal_q > 0 else 0.0
    min_kg = round(min_q / 100.0, 2) if min_q > 0 else 0.0
    max_kg = round(max_q / 100.0, 2) if max_q > 0 else 0.0

    rec_key = _build_record_key(commodity, market, state, variety, grade, arrival_date)
    digest = hashlib.sha1(rec_key.encode("utf-8")).hexdigest()[:12]
    slug_comm = re.sub(r"[^a-z0-9]+", "-", commodity.lower()).strip("-")[:24] or "crop"
    slug_mkt = re.sub(r"[^a-z0-9]+", "-", market.lower()).strip("-")[:24] or "mandi"

    arrival_iso = _parse_arrival_date_iso(arrival_date)
    last_updated = synced_iso or row.get("last_updated") or datetime.now(IST).isoformat()

    return {
        "id": f"enam-{slug_comm}-{slug_mkt}-{digest}",
        "record_key": rec_key,
        "commodity": commodity,
        "variety": variety,
        "grade": grade,
        "category": _infer_category(commodity),
        "state": state or "Unknown",
        "district": district,
        "market_name": market,
        "min_price": min_kg,
        "max_price": max_kg,
        "modal_price": modal_kg,
        "min_price_quintal": min_q,
        "max_price_quintal": max_q,
        "modal_price_quintal": modal_q,
        "unit": "kg",
        "price_unit": "Rs./Quintal",
        "daily_change_percent": 0.0,
        "arrivals_quintal": 0,
        "arrival_date": arrival_date or "Unavailable",
        "arrival_date_iso": arrival_iso,
        "trend": "stable",
        "source": "eNAM",
        "source_updated_date": source_updated_date or row.get("source_updated_date"),
        "last_updated": last_updated,
    }


# ─── SQLite Database Persistence & Historical Archive ─────────────────────────


def _get_sqlite_conn() -> sqlite3.Connection:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(SQLITE_DB_FILE), timeout=15)
    conn.row_factory = sqlite3.Row
    return conn


def _init_sqlite_schema() -> None:
    with _DB_LOCK:
        conn = _get_sqlite_conn()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS enam_market_prices (
                    id TEXT PRIMARY KEY,
                    record_key TEXT NOT NULL UNIQUE,
                    commodity TEXT NOT NULL,
                    variety TEXT NOT NULL,
                    grade TEXT NOT NULL,
                    category TEXT NOT NULL,
                    state TEXT NOT NULL,
                    district TEXT NOT NULL,
                    market_name TEXT NOT NULL,
                    min_price REAL NOT NULL,
                    max_price REAL NOT NULL,
                    modal_price REAL NOT NULL,
                    min_price_quintal REAL NOT NULL,
                    max_price_quintal REAL NOT NULL,
                    modal_price_quintal REAL NOT NULL,
                    unit TEXT NOT NULL,
                    price_unit TEXT NOT NULL,
                    arrival_date TEXT NOT NULL,
                    arrival_date_iso TEXT,
                    source TEXT NOT NULL,
                    source_updated_date TEXT,
                    last_updated TEXT
                );
                CREATE TABLE IF NOT EXISTS enam_price_history (
                    history_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    record_key TEXT NOT NULL UNIQUE,
                    commodity TEXT NOT NULL,
                    variety TEXT NOT NULL,
                    grade TEXT NOT NULL,
                    category TEXT NOT NULL,
                    state TEXT NOT NULL,
                    district TEXT NOT NULL,
                    market_name TEXT NOT NULL,
                    min_price REAL NOT NULL,
                    max_price REAL NOT NULL,
                    modal_price REAL NOT NULL,
                    min_price_quintal REAL NOT NULL,
                    max_price_quintal REAL NOT NULL,
                    modal_price_quintal REAL NOT NULL,
                    unit TEXT NOT NULL,
                    price_unit TEXT NOT NULL,
                    arrival_date TEXT NOT NULL,
                    arrival_date_iso TEXT,
                    source TEXT NOT NULL,
                    recorded_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS enam_sync_metadata (
                    id TEXT PRIMARY KEY,
                    last_sync_time TEXT,
                    last_sync_timestamp REAL,
                    source_updated_date TEXT,
                    total_available_api INTEGER,
                    total_records INTEGER,
                    sync_error TEXT
                );
                CREATE INDEX IF NOT EXISTS idx_hist_comm ON enam_price_history(commodity, arrival_date_iso DESC);
                CREATE INDEX IF NOT EXISTS idx_cur_comm ON enam_market_prices(commodity);
                CREATE INDEX IF NOT EXISTS idx_cur_state ON enam_market_prices(state);
                """
            )
            conn.commit()
        finally:
            conn.close()


def _save_to_sqlite(
    records: List[dict],
    last_sync_time: Optional[str],
    last_sync_timestamp: float,
    source_updated_date: Optional[str],
    total_available_api: int,
    sync_error: Optional[str] = None,
    replace_current: bool = True,
) -> None:
    """Persist deduplicated records to current snapshot table and historical archive."""
    if not records:
        return
    try:
        _init_sqlite_schema()
        now_iso = datetime.now(IST).isoformat()
        rows_cur = [
            (
                r["id"],
                r["record_key"],
                r["commodity"],
                r["variety"],
                r["grade"],
                r["category"],
                r["state"],
                r.get("district", ""),
                r["market_name"],
                r["min_price"],
                r["max_price"],
                r["modal_price"],
                r["min_price_quintal"],
                r["max_price_quintal"],
                r["modal_price_quintal"],
                r["unit"],
                r["price_unit"],
                r["arrival_date"],
                r.get("arrival_date_iso"),
                r["source"],
                r.get("source_updated_date") or source_updated_date,
                r.get("last_updated") or now_iso,
            )
            for r in records
        ]
        rows_hist = [
            (
                r["record_key"],
                r["commodity"],
                r["variety"],
                r["grade"],
                r["category"],
                r["state"],
                r.get("district", ""),
                r["market_name"],
                r["min_price"],
                r["max_price"],
                r["modal_price"],
                r["min_price_quintal"],
                r["max_price_quintal"],
                r["modal_price_quintal"],
                r["unit"],
                r["price_unit"],
                r["arrival_date"],
                r.get("arrival_date_iso"),
                r["source"],
                r.get("last_updated") or now_iso,
            )
            for r in records
        ]

        with _DB_LOCK:
            conn = _get_sqlite_conn()
            try:
                if replace_current:
                    conn.execute("DELETE FROM enam_market_prices")
                conn.executemany(
                    """
                    INSERT INTO enam_market_prices (
                        id, record_key, commodity, variety, grade, category, state, district, market_name,
                        min_price, max_price, modal_price, min_price_quintal, max_price_quintal, modal_price_quintal,
                        unit, price_unit, arrival_date, arrival_date_iso, source, source_updated_date, last_updated
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(record_key) DO UPDATE SET
                        min_price=excluded.min_price,
                        max_price=excluded.max_price,
                        modal_price=excluded.modal_price,
                        min_price_quintal=excluded.min_price_quintal,
                        max_price_quintal=excluded.max_price_quintal,
                        modal_price_quintal=excluded.modal_price_quintal,
                        source_updated_date=excluded.source_updated_date,
                        last_updated=excluded.last_updated
                    """,
                    rows_cur,
                )
                conn.executemany(
                    """
                    INSERT INTO enam_price_history (
                        record_key, commodity, variety, grade, category, state, district, market_name,
                        min_price, max_price, modal_price, min_price_quintal, max_price_quintal, modal_price_quintal,
                        unit, price_unit, arrival_date, arrival_date_iso, source, recorded_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(record_key) DO UPDATE SET
                        min_price=excluded.min_price,
                        max_price=excluded.max_price,
                        modal_price=excluded.modal_price,
                        min_price_quintal=excluded.min_price_quintal,
                        max_price_quintal=excluded.max_price_quintal,
                        modal_price_quintal=excluded.modal_price_quintal,
                        recorded_at=excluded.recorded_at
                    """,
                    rows_hist,
                )
                conn.execute(
                    """
                    INSERT INTO enam_sync_metadata (
                        id, last_sync_time, last_sync_timestamp, source_updated_date,
                        total_available_api, total_records, sync_error
                    ) VALUES ('default', ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        last_sync_time=excluded.last_sync_time,
                        last_sync_timestamp=excluded.last_sync_timestamp,
                        source_updated_date=excluded.source_updated_date,
                        total_available_api=excluded.total_available_api,
                        total_records=excluded.total_records,
                        sync_error=excluded.sync_error
                    """,
                    (
                        last_sync_time,
                        last_sync_timestamp,
                        source_updated_date,
                        total_available_api,
                        len(records),
                        sync_error,
                    ),
                )
                conn.commit()
            finally:
                conn.close()
    except Exception as exc:
        logger.warning("SQLite persistence warning: %s", exc)


def _load_from_sqlite() -> bool:
    """Load current snapshot & metadata from SQLite if present."""
    if not SQLITE_DB_FILE.exists():
        return False
    try:
        _init_sqlite_schema()
        with _DB_LOCK:
            conn = _get_sqlite_conn()
            try:
                rows = conn.execute("SELECT * FROM enam_market_prices").fetchall()
                if not rows:
                    return False
                meta = conn.execute(
                    "SELECT * FROM enam_sync_metadata WHERE id = 'default'"
                ).fetchone()
            finally:
                conn.close()

        records = [dict(r) for r in rows]
        with _STORE_LOCK:
            _CENTRAL_STORE["records"] = records
            if meta:
                _CENTRAL_STORE["last_sync_time"] = meta["last_sync_time"]
                _CENTRAL_STORE["last_sync_timestamp"] = float(meta["last_sync_timestamp"] or 0.0)
                _CENTRAL_STORE["source_updated_date"] = meta["source_updated_date"]
                _CENTRAL_STORE["total_available_api"] = meta["total_available_api"] or len(records)
            _CENTRAL_STORE["total_records"] = len(records)
            _rebuild_metadata_unlocked()
        logger.info("Loaded %d eNAM records from SQLite database", len(records))
        return True
    except Exception as exc:
        logger.warning("Failed loading eNAM records from SQLite: %s", exc)
        return False


def _persist_to_supabase_sync(
    records: List[dict],
    last_sync_time: Optional[str],
    last_sync_timestamp: float,
    source_updated_date: Optional[str],
    total_available_api: int,
    total_commodities: int,
    total_markets: int,
    sync_error: Optional[str],
) -> None:
    """Best-effort upsert to Supabase Postgres if live credentials are configured."""
    url = "".join((settings.SUPABASE_URL or "").split()).rstrip("/")
    key = "".join((settings.SUPABASE_SERVICE_ROLE_KEY or "").split())
    if not url or not key or "your-project" in url or "your-service-role-key" in key:
        return

    try:
        from supabase import create_client

        sb = create_client(url, key)
        chunk_size = 500
        now_iso = datetime.now(IST).isoformat()
        for i in range(0, len(records), chunk_size):
            batch = records[i : i + chunk_size]
            cur_rows = [
                {
                    "id": r["id"],
                    "record_key": r["record_key"],
                    "commodity": r["commodity"],
                    "variety": r["variety"],
                    "grade": r["grade"],
                    "category": r["category"],
                    "state": r["state"],
                    "district": r.get("district", ""),
                    "market_name": r["market_name"],
                    "min_price": r["min_price"],
                    "max_price": r["max_price"],
                    "modal_price": r["modal_price"],
                    "min_price_quintal": r["min_price_quintal"],
                    "max_price_quintal": r["max_price_quintal"],
                    "modal_price_quintal": r["modal_price_quintal"],
                    "unit": r["unit"],
                    "price_unit": r["price_unit"],
                    "arrival_date": r["arrival_date"],
                    "arrival_date_iso": r.get("arrival_date_iso"),
                    "source": r["source"],
                    "source_updated_date": r.get("source_updated_date") or source_updated_date,
                    "last_synced_at": now_iso,
                }
                for r in batch
            ]
            sb.table("enam_market_prices").upsert(cur_rows, on_conflict="record_key").execute()

            hist_rows = [
                {
                    "record_key": r["record_key"],
                    "commodity": r["commodity"],
                    "variety": r["variety"],
                    "grade": r["grade"],
                    "category": r["category"],
                    "state": r["state"],
                    "district": r.get("district", ""),
                    "market_name": r["market_name"],
                    "min_price": r["min_price"],
                    "max_price": r["max_price"],
                    "modal_price": r["modal_price"],
                    "min_price_quintal": r["min_price_quintal"],
                    "max_price_quintal": r["max_price_quintal"],
                    "modal_price_quintal": r["modal_price_quintal"],
                    "unit": r["unit"],
                    "price_unit": r["price_unit"],
                    "arrival_date": r["arrival_date"],
                    "arrival_date_iso": r.get("arrival_date_iso"),
                    "source": r["source"],
                    "recorded_at": now_iso,
                }
                for r in batch
            ]
            sb.table("enam_price_history").upsert(hist_rows, on_conflict="record_key").execute()

        sb.table("enam_sync_metadata").upsert(
            {
                "id": "default",
                "last_sync_time": last_sync_time,
                "last_sync_timestamp": last_sync_timestamp,
                "source_updated_date": source_updated_date,
                "total_available_api": total_available_api,
                "total_records": len(records),
                "total_commodities": total_commodities,
                "total_markets": total_markets,
                "sync_error": redact_secrets(sync_error),
                "updated_at": now_iso,
            },
            on_conflict="id",
        ).execute()
        logger.info("Persisted %d eNAM records & history to Supabase", len(records))
    except Exception as exc:
        logger.warning("Supabase eNAM persistence skipped/warning: %s", exc)


def _save_to_disk(payload: dict) -> None:
    """Save synchronized eNAM data to disk JSON cache."""
    try:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        with open(CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        logger.info("Saved %d eNAM records to %s", len(payload.get("records", [])), CACHE_FILE)
    except Exception as exc:
        logger.warning("Failed saving eNAM cache to disk: %s", exc)


def _load_from_disk() -> bool:
    """Load cached eNAM data from disk JSON if available and normalize missing fields."""
    if not CACHE_FILE.exists():
        return False
    try:
        with open(CACHE_FILE, "r", encoding="utf-8") as f:
            payload = json.load(f)
        raw_records = payload.get("records", [])
        if not raw_records:
            return False

        last_sync_time = payload.get("last_sync_time")
        last_sync_ts = float(payload.get("last_sync_timestamp") or 0.0)
        source_updated = payload.get("source_updated_date")
        total_api = payload.get("total_available_api", len(raw_records))

        normalized: List[dict] = []
        seen_keys: Set[str] = set()
        for r in raw_records:
            if not isinstance(r, dict):
                continue
            # Ensure record_key, arrival_date_iso, and non-zero validation are applied
            if r.get("record_key") and (r.get("modal_price", 0) > 0 or r.get("min_price", 0) > 0 or r.get("max_price", 0) > 0):
                rec = dict(r)
                rec.setdefault("arrival_date_iso", _parse_arrival_date_iso(rec.get("arrival_date", "")))
                rec.setdefault("last_updated", last_sync_time or "")
                rec["price_unit"] = "Rs./Quintal"
            else:
                rec = _format_record(r, synced_iso=last_sync_time, source_updated_date=source_updated)
            if not rec:
                continue
            rk = rec["record_key"]
            if rk in seen_keys:
                continue
            seen_keys.add(rk)
            normalized.append(rec)

        if not normalized:
            return False

        with _STORE_LOCK:
            _CENTRAL_STORE["records"] = normalized
            _CENTRAL_STORE["last_sync_time"] = last_sync_time
            _CENTRAL_STORE["last_sync_timestamp"] = last_sync_ts
            _CENTRAL_STORE["source_updated_date"] = source_updated
            _CENTRAL_STORE["total_available_api"] = total_api
            _CENTRAL_STORE["total_records"] = len(normalized)
            _rebuild_metadata_unlocked()

        # Seed SQLite DB so historical & SQL queries work immediately
        _save_to_sqlite(
            normalized,
            last_sync_time=last_sync_time,
            last_sync_timestamp=last_sync_ts,
            source_updated_date=source_updated,
            total_available_api=total_api,
            sync_error=None,
            replace_current=True,
        )
        logger.info("Loaded %d eNAM records from disk cache", len(normalized))
        return True
    except Exception as exc:
        logger.warning("Error reading eNAM disk cache: %s", exc)
        return False


def _rebuild_metadata_unlocked() -> None:
    """Rebuild indexing and summary sets."""
    records = _CENTRAL_STORE["records"]
    comms: Set[str] = set()
    states: Set[str] = set()
    districts: Set[str] = set()
    markets: Set[str] = set()
    cats: Set[str] = set()

    for r in records:
        if r.get("commodity"):
            comms.add(r["commodity"])
        if r.get("state"):
            states.add(r["state"])
        if r.get("district"):
            districts.add(r["district"])
        if r.get("market_name"):
            markets.add(r["market_name"])
        if r.get("category"):
            cats.add(r["category"])

    _CENTRAL_STORE["total_commodities"] = len(comms)
    _CENTRAL_STORE["total_markets"] = len(markets)
    _CENTRAL_STORE["all_commodities"] = sorted(comms)
    _CENTRAL_STORE["all_states"] = sorted(states)
    _CENTRAL_STORE["all_districts"] = sorted(districts)
    _CENTRAL_STORE["all_markets"] = sorted(markets)
    _CENTRAL_STORE["all_categories"] = sorted(cats)


def _is_cache_stale_unlocked(now_ts: Optional[float] = None) -> bool:
    """Return True if cache has expired or has a sync error."""
    if not _CENTRAL_STORE["records"]:
        return True
    if _CENTRAL_STORE["sync_error"]:
        return True
    now = now_ts if now_ts is not None else time.time()
    last_ts = _CENTRAL_STORE["last_sync_timestamp"] or 0.0
    return (now - last_ts) >= CACHE_TTL_SECONDS


def sync_enam_data(
    force: bool = False,
    max_pages: int = 30,
    page_size: int = 1000,
    respect_cooldown: bool = False,
) -> Dict[str, Any]:
    """Fetch complete crop and mandi price records from eNAM / data.gov.in.

    Paginates through ALL available pages until all records from the API
    (`total`) have been retrieved (up to `max_pages` safety cap), validates and
    deduplicates records, and persists to memory, SQLite (current + history),
    disk cache, and Supabase (if configured).
    Preserves previous good data if a sync attempt fails.
    """
    now = time.time()
    with _STORE_LOCK:
        if _CENTRAL_STORE["is_syncing"]:
            return {
                "status": "sync_in_progress",
                "total_records": _CENTRAL_STORE["total_records"],
                "total_commodities": _CENTRAL_STORE["total_commodities"],
                "total_markets": _CENTRAL_STORE["total_markets"],
                "last_sync_time": _CENTRAL_STORE["last_sync_time"],
                "is_live": not _is_cache_stale_unlocked(now),
            }
        last_ts = _CENTRAL_STORE["last_sync_timestamp"] or 0.0
        if (
            respect_cooldown
            and _CENTRAL_STORE["records"]
            and (now - last_ts) < MANUAL_SYNC_COOLDOWN_SECONDS
        ):
            return {
                "status": "rate_limited",
                "message": "Data was synchronized moments ago. Using latest synced e-NAM dataset.",
                "total_records": _CENTRAL_STORE["total_records"],
                "total_commodities": _CENTRAL_STORE["total_commodities"],
                "total_markets": _CENTRAL_STORE["total_markets"],
                "last_sync_time": _CENTRAL_STORE["last_sync_time"],
                "is_live": not _is_cache_stale_unlocked(now),
            }
        if not force and not _is_cache_stale_unlocked(now):
            return {
                "status": "cached",
                "total_records": _CENTRAL_STORE["total_records"],
                "total_commodities": _CENTRAL_STORE["total_commodities"],
                "total_markets": _CENTRAL_STORE["total_markets"],
                "last_sync_time": _CENTRAL_STORE["last_sync_time"],
                "is_live": True,
            }
        _CENTRAL_STORE["is_syncing"] = True

    api_key = (settings.mandi_api_key or "").strip()
    if not api_key or api_key in ("your-data-gov-in-api-key", "your-api-key-here"):
        err_msg = "DATA_GOV_API_KEY is not configured in backend environment"
        with _STORE_LOCK:
            _CENTRAL_STORE["is_syncing"] = False
            _CENTRAL_STORE["sync_error"] = err_msg
            has_cached = len(_CENTRAL_STORE["records"]) > 0
            total_rec = _CENTRAL_STORE["total_records"]
            total_comm = _CENTRAL_STORE["total_commodities"]
            total_mkt = _CENTRAL_STORE["total_markets"]
            last_sync = _CENTRAL_STORE["last_sync_time"]
        return {
            "status": "stale_fallback" if has_cached else "unavailable",
            "message": f"{err_msg}. {'Serving cached e-NAM snapshot.' if has_cached else 'No cached snapshot available.'}",
            "total_records": total_rec,
            "total_commodities": total_comm,
            "total_markets": total_mkt,
            "last_sync_time": last_sync,
            "is_live": False,
        }

    headers = mandi_request_headers({"User-Agent": USER_AGENT, "Accept": "application/json"})
    all_raw_records: List[dict] = []
    offset = 0
    api_total = 0
    source_updated_date: Optional[str] = None
    last_error: Optional[str] = None
    current_page_size = max(100, min(int(page_size), 2500))

    try:
        for page in range(max_pages):
            page_records = None
            for attempt in range(3):
                params = {
                    "api-key": api_key,
                    "format": "json",
                    "limit": current_page_size,
                    "offset": offset,
                }
                try:
                    resp = requests.get(
                        MANDI_API_URL,
                        params=params,
                        headers=headers,
                        timeout=(10, 20),
                    )
                    if resp.status_code == 429:
                        retry_after = float(resp.headers.get("Retry-After") or (1.5 * (attempt + 1)))
                        logger.warning("eNAM API rate limited (429) at offset %d; sleeping %.1fs", offset, retry_after)
                        time.sleep(min(retry_after, 5.0))
                        continue
                    resp.raise_for_status()
                    data = resp.json()
                    if not isinstance(data, dict):
                        raise ValueError("Invalid JSON response format from eNAM API")
                    if page == 0:
                        api_total = int(data.get("total") or 0)
                        source_updated_date = data.get("updated_date") or data.get("updated")
                    page_records = data.get("records", [])
                    break
                except (requests.Timeout, requests.ConnectionError, requests.HTTPError, ValueError) as err:
                    last_error = redact_secrets(str(err))
                    logger.warning(
                        "eNAM page %d (offset %d, limit %d, attempt %d) failed: %s",
                        page,
                        offset,
                        current_page_size,
                        attempt + 1,
                        last_error,
                    )
                    # Adaptive fallback: reduce page size if upstream times out or rejects large limit
                    if current_page_size > 500:
                        current_page_size = 500
                    elif current_page_size > 200:
                        current_page_size = 200
                    if attempt < 2:
                        time.sleep(0.8 * (attempt + 1))

            if page_records is None or not page_records:
                break

            all_raw_records.extend(page_records)
            offset += len(page_records)

            if api_total > 0 and offset >= api_total:
                break
            if len(page_records) < current_page_size:
                break

        if all_raw_records:
            synced_iso = datetime.now(IST).isoformat()
            seen_keys: Set[str] = set()
            formatted: List[dict] = []
            for raw in all_raw_records:
                if not isinstance(raw, dict):
                    continue
                rec = _format_record(
                    raw,
                    synced_iso=synced_iso,
                    source_updated_date=source_updated_date,
                )
                if not rec:
                    continue
                rk = rec["record_key"]
                if rk in seen_keys:
                    continue
                seen_keys.add(rk)
                formatted.append(rec)

            fresh_count = len(formatted)
            if formatted:
                with _STORE_LOCK:
                    previous_records = list(_CENTRAL_STORE["records"])
                formatted = _merge_with_previous(formatted, previous_records)
                logger.info(
                    "eNAM sync fetched %d fresh records; %d after merging with earlier prices",
                    fresh_count,
                    len(formatted),
                )
                sync_ts = time.time()
                now_str = datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST")
                with _STORE_LOCK:
                    _CENTRAL_STORE["records"] = formatted
                    _CENTRAL_STORE["total_records"] = len(formatted)
                    _CENTRAL_STORE["total_available_api"] = api_total or len(formatted)
                    _CENTRAL_STORE["last_sync_time"] = now_str
                    _CENTRAL_STORE["last_sync_timestamp"] = sync_ts
                    _CENTRAL_STORE["source_updated_date"] = source_updated_date
                    if api_total > 0 and len(all_raw_records) < api_total * 0.5 and last_error:
                        _CENTRAL_STORE["sync_error"] = f"Partial sync ({len(formatted)} records): {last_error}"
                    else:
                        _CENTRAL_STORE["sync_error"] = None
                    _rebuild_metadata_unlocked()
                    tot_comm = _CENTRAL_STORE["total_commodities"]
                    tot_mkt = _CENTRAL_STORE["total_markets"]
                    sync_err = _CENTRAL_STORE["sync_error"]

                _save_to_sqlite(
                    formatted,
                    last_sync_time=now_str,
                    last_sync_timestamp=sync_ts,
                    source_updated_date=source_updated_date,
                    total_available_api=api_total or len(formatted),
                    sync_error=sync_err,
                    replace_current=True,
                )
                _save_to_disk(
                    {
                        "records": formatted,
                        "last_sync_time": now_str,
                        "last_sync_timestamp": sync_ts,
                        "source_updated_date": source_updated_date,
                        "total_available_api": api_total or len(formatted),
                    }
                )
                _persist_to_supabase_sync(
                    formatted,
                    last_sync_time=now_str,
                    last_sync_timestamp=sync_ts,
                    source_updated_date=source_updated_date,
                    total_available_api=api_total or len(formatted),
                    total_commodities=tot_comm,
                    total_markets=tot_mkt,
                    sync_error=sync_err,
                )

                logger.info(
                    "eNAM synchronization completed: %d records (%d commodities, %d markets)",
                    len(formatted),
                    tot_comm,
                    tot_mkt,
                )
                return {
                    "status": "success",
                    "total_records": len(formatted),
                    "total_commodities": tot_comm,
                    "total_markets": tot_mkt,
                    "last_sync_time": now_str,
                    "source_updated_date": source_updated_date,
                    "is_live": sync_err is None,
                }

        # Live fetch returned 0 records — preserve last known good cache and mark stale
        err_msg = last_error or "eNAM API returned no records"
        with _STORE_LOCK:
            _CENTRAL_STORE["sync_error"] = err_msg
            has_cached = len(_CENTRAL_STORE["records"]) > 0
            tot_rec = _CENTRAL_STORE["total_records"]
            tot_comm = _CENTRAL_STORE["total_commodities"]
            tot_mkt = _CENTRAL_STORE["total_markets"]
            last_sync = _CENTRAL_STORE["last_sync_time"]
        return {
            "status": "stale_fallback" if has_cached else "unavailable",
            "message": err_msg,
            "total_records": tot_rec,
            "total_commodities": tot_comm,
            "total_markets": tot_mkt,
            "last_sync_time": last_sync,
            "is_live": False,
        }

    except Exception as exc:
        logger.warning("Unexpected eNAM sync error: %s", exc)
        with _STORE_LOCK:
            _CENTRAL_STORE["sync_error"] = redact_secrets(str(exc))
            has_cached = len(_CENTRAL_STORE["records"]) > 0
            tot_rec = _CENTRAL_STORE["total_records"]
            last_sync = _CENTRAL_STORE["last_sync_time"]
        return {
            "status": "stale_fallback" if has_cached else "unavailable",
            "message": str(exc),
            "total_records": tot_rec,
            "last_sync_time": last_sync,
            "is_live": False,
        }
    finally:
        with _STORE_LOCK:
            _CENTRAL_STORE["is_syncing"] = False


def _trigger_background_sync() -> None:
    """Kick off a non-blocking background sync with cooldown protection."""
    global _LAST_BG_SYNC_ATTEMPT_TS
    now = time.time()
    with _STORE_LOCK:
        if _CENTRAL_STORE["is_syncing"]:
            return
        if (now - _LAST_BG_SYNC_ATTEMPT_TS) < AUTO_SYNC_RETRY_COOLDOWN_SECONDS:
            return
        _LAST_BG_SYNC_ATTEMPT_TS = now
    t = threading.Thread(target=sync_enam_data, kwargs={"force": True}, daemon=True)
    t.start()


def ensure_enam_data_loaded() -> None:
    """Ensure data is loaded on startup from SQLite/disk and auto-refreshed if stale."""
    with _STORE_LOCK:
        has_records = bool(_CENTRAL_STORE["records"])
        stale = _is_cache_stale_unlocked()

    if not has_records:
        loaded = _load_from_sqlite() or _load_from_disk()
        with _STORE_LOCK:
            stale = _is_cache_stale_unlocked()
        if not loaded or stale:
            _trigger_background_sync()
    elif stale:
        _trigger_background_sync()


# Initialize from local DB / disk cache on import
ensure_enam_data_loaded()


# ─── Query Interfaces ─────────────────────────────────────────────────────────


def get_all_enam_records(
    search: Optional[str] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    market: Optional[str] = None,
    category: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    sort_by: Optional[str] = "commodity",
    sort_order: Optional[str] = "asc",
    page: int = 1,
    page_size: int = 50,
) -> Dict[str, Any]:
    """Retrieve filtered, sorted, paginated eNAM records from centralized store."""
    ensure_enam_data_loaded()

    now = time.time()
    with _STORE_LOCK:
        records = list(_CENTRAL_STORE["records"])
        last_sync = _CENTRAL_STORE["last_sync_time"]
        source_updated = _CENTRAL_STORE["source_updated_date"]
        sync_error = _CENTRAL_STORE["sync_error"]
        is_stale = _is_cache_stale_unlocked(now)
        is_live = bool(records) and not is_stale and not sync_error

    # Filtering
    if state and state.lower() != "all":
        records = [r for r in records if _state_matches(r.get("state", ""), state)]

    if district and district.lower() != "all":
        records = [r for r in records if r.get("district", "").lower() == district.lower()]

    if market and market.lower() != "all":
        records = [r for r in records if r.get("market_name", "").lower() == market.lower()]

    if category and category.lower() != "all":
        records = [r for r in records if r.get("category", "").lower() == category.lower()]

    if min_price is not None:
        records = [r for r in records if (r.get("modal_price") or 0) >= min_price]

    if max_price is not None:
        records = [r for r in records if (r.get("modal_price") or 0) <= max_price]

    if search:
        q = search.lower().strip()
        records = [
            r
            for r in records
            if q in r.get("commodity", "").lower()
            or q in r.get("market_name", "").lower()
            or q in r.get("variety", "").lower()
            or q in r.get("district", "").lower()
            or q in r.get("state", "").lower()
        ]

    # Sorting
    reverse = (sort_order or "asc").lower() == "desc"
    if sort_by == "modal_price":
        records.sort(key=lambda x: x.get("modal_price", 0), reverse=reverse)
    elif sort_by == "min_price":
        records.sort(key=lambda x: x.get("min_price", 0), reverse=reverse)
    elif sort_by == "max_price":
        records.sort(key=lambda x: x.get("max_price", 0), reverse=reverse)
    elif sort_by == "arrival_date":
        def _date_key(rec: dict) -> Tuple[int, int, int]:
            s_val = rec.get("arrival_date", "")
            parts = s_val.split("/")
            if len(parts) == 3:
                try:
                    return (int(parts[2]), int(parts[1]), int(parts[0]))
                except ValueError:
                    pass
            return (0, 0, 0)

        records.sort(key=_date_key, reverse=reverse)
    elif sort_by == "market":
        records.sort(key=lambda x: x.get("market_name", "").lower(), reverse=reverse)
    else:
        records.sort(
            key=lambda x: (x.get("commodity", "").lower(), x.get("market_name", "").lower()),
            reverse=reverse,
        )

    total_filtered = len(records)
    total_pages = max(1, (total_filtered + page_size - 1) // page_size) if page_size > 0 else 1
    safe_page = min(max(1, page), total_pages)
    start_idx = (safe_page - 1) * page_size
    end_idx = start_idx + page_size
    paged_records = records[start_idx:end_idx] if page_size > 0 else records

    markets_count = len({r.get("market_name") for r in records})
    commodities_count = len({r.get("commodity") for r in records})

    return {
        "records": paged_records,
        "total_records": total_filtered,
        "total_pages": total_pages,
        "current_page": safe_page,
        "page_size": page_size,
        "markets_covered": markets_count,
        "commodities_covered": commodities_count,
        "last_sync_time": last_sync,
        "source_updated_date": source_updated,
        "source": "eNAM",
        "is_live": is_live,
        "is_stale": is_stale,
        "sync_error": redact_secrets(sync_error),
    }


def _match_crop(commodity_value: str, crop_clean: str) -> int:
    """Return match priority (2=exact, 1=word-boundary match, 0=no match)."""
    comm_low = (commodity_value or "").lower().strip()
    if not comm_low or not crop_clean:
        return 0
    if comm_low == crop_clean:
        return 2
    normalized = re.sub(r"[/()\-]+", " ", comm_low)
    pattern = r"(?:^|\s)" + re.escape(crop_clean) + r"(?:$|\s)"
    if re.search(pattern, normalized):
        return 1
    if " " in crop_clean and crop_clean in normalized:
        return 1
    return 0


def query_enam_for_crops_with_meta(
    crops: List[str],
    state: Optional[str] = None,
    district: Optional[str] = None,
    market: Optional[str] = None,
    limit: int = 25,
) -> Dict[str, Any]:
    """Retrieve matching eNAM records plus sync status metadata for one or more crops."""
    ensure_enam_data_loaded()

    now = time.time()
    with _STORE_LOCK:
        all_records = list(_CENTRAL_STORE["records"])
        last_sync = _CENTRAL_STORE["last_sync_time"]
        sync_error = _CENTRAL_STORE["sync_error"]
        is_stale = _is_cache_stale_unlocked(now)
        is_live = bool(all_records) and not is_stale and not sync_error

    results: Dict[str, List[dict]] = {}
    totals: Dict[str, int] = {}

    for crop in crops:
        c_clean = crop.lower().strip()
        scored: List[Tuple[int, dict]] = []
        for r in all_records:
            score = _match_crop(r.get("commodity", ""), c_clean)
            if score == 0:
                continue
            if state and state.lower() != "all":
                if not _state_matches(r.get("state", ""), state):
                    continue
            if district and district.lower() != "all":
                d_val = r.get("district", "").lower()
                if district.lower() not in d_val and d_val != district.lower():
                    continue
            if market and market.lower() != "all":
                m_val = r.get("market_name", "").lower()
                d_val = r.get("district", "").lower()
                if market.lower() not in m_val and market.lower() not in d_val:
                    continue
            scored.append((score, r))

        has_exact = any(s == 2 for s, _ in scored)
        filtered = [r for s, r in scored if (s == 2 if has_exact else True)]
        filtered.sort(key=lambda x: x.get("modal_price", 0), reverse=True)

        totals[crop] = len(filtered)
        results[crop] = filtered[:limit] if limit > 0 else filtered

    return {
        "results": results,
        "totals": totals,
        "last_sync_time": last_sync,
        "is_live": is_live,
        "is_stale": is_stale,
        "sync_error": redact_secrets(sync_error),
        "total_store_records": len(all_records),
    }


def query_enam_for_crops(
    crops: List[str],
    state: Optional[str] = None,
    district: Optional[str] = None,
    market: Optional[str] = None,
    limit: int = 15,
) -> Dict[str, List[dict]]:
    """Backward-compatible helper returning only the crop->records mapping."""
    return query_enam_for_crops_with_meta(
        crops=crops,
        state=state,
        district=district,
        market=market,
        limit=limit,
    )["results"]


def get_historical_prices(
    commodity: str,
    state: Optional[str] = None,
    market: Optional[str] = None,
    limit: int = 100,
) -> List[Dict[str, Any]]:
    """Retrieve historical price records for a commodity from the SQLite archive."""
    ensure_enam_data_loaded()
    if not SQLITE_DB_FILE.exists():
        return []
    try:
        with _DB_LOCK:
            conn = _get_sqlite_conn()
            try:
                sql = "SELECT * FROM enam_price_history WHERE LOWER(commodity) LIKE ?"
                params: List[Any] = [f"%{commodity.strip().lower()}%"]
                if state and state.lower() != "all":
                    eq = _STATE_EQUIVALENTS.get(state.strip().lower(), {state.strip().lower()})
                    placeholders = ",".join("?" for _ in eq)
                    sql += f" AND LOWER(state) IN ({placeholders})"
                    params.extend(sorted(eq))
                if market:
                    sql += " AND LOWER(market_name) LIKE ?"
                    params.append(f"%{market.strip().lower()}%")
                sql += " ORDER BY COALESCE(arrival_date_iso, '') DESC, modal_price DESC LIMIT ?"
                params.append(limit)
                rows = conn.execute(sql, params).fetchall()
                return [dict(r) for r in rows]
            finally:
                conn.close()
    except Exception as exc:
        logger.warning("Historical price query error: %s", exc)
        return []


def get_enam_metadata(
    state: Optional[str] = None,
    district: Optional[str] = None,
) -> Dict[str, Any]:
    """Return available states, cascading districts/markets, commodities, and sync status."""
    ensure_enam_data_loaded()
    now = time.time()
    with _STORE_LOCK:
        records = list(_CENTRAL_STORE["records"])
        total_records = _CENTRAL_STORE["total_records"]
        total_commodities = _CENTRAL_STORE["total_commodities"]
        total_markets = _CENTRAL_STORE["total_markets"]
        all_commodities = list(_CENTRAL_STORE["all_commodities"])
        all_states = list(_CENTRAL_STORE["all_states"])
        all_categories = list(_CENTRAL_STORE["all_categories"])
        last_sync = _CENTRAL_STORE["last_sync_time"]
        source_updated = _CENTRAL_STORE["source_updated_date"]
        sync_error = _CENTRAL_STORE["sync_error"]
        is_stale = _is_cache_stale_unlocked(now)
        is_live = bool(records) and not is_stale and not sync_error

        scoped_for_districts = records
        if state and state.lower() != "all":
            scoped_for_districts = [
                r for r in records if _state_matches(r.get("state", ""), state)
            ]
        all_districts = sorted({r.get("district") for r in scoped_for_districts if r.get("district")})

        scoped_for_markets = scoped_for_districts
        if district and district.lower() != "all":
            scoped_for_markets = [
                r for r in scoped_for_districts if r.get("district", "").lower() == district.lower()
            ]
        all_markets = sorted({r.get("market_name") for r in scoped_for_markets if r.get("market_name")})

        return {
            "total_records": total_records,
            "total_commodities": total_commodities,
            "total_markets": total_markets,
            "all_commodities": all_commodities,
            "all_states": all_states,
            "all_districts": all_districts,
            "all_markets": all_markets,
            "all_categories": all_categories,
            "last_sync_time": last_sync,
            "source_updated_date": source_updated,
            "source": "eNAM",
            "is_live": is_live,
            "is_stale": is_stale,
            "sync_error": redact_secrets(sync_error),
        }
