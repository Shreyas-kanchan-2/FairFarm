"""Centralized e-NAM / data.gov.in Agricultural Market Service.

Provides complete nationwide commodity mandi rate retrieval with:
- Multi-page pagination to fetch ALL available commodities from eNAM.
- Background and on-demand synchronization.
- Disk and in-memory caching so all endpoints and the SVS chatbot share
  the exact same authoritative source of truth.
- Robust query search, state/district/market filtering, multi-crop queries,
  and market comparisons.
"""

import json
import logging
import os
import threading
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

import requests
from app.config import MANDI_API_URL, settings

logger = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30))
CACHE_DIR = Path(__file__).resolve().parent.parent / "data"
CACHE_FILE = CACHE_DIR / "enam_prices_cache.json"

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

# In-memory store
_CENTRAL_STORE: Dict[str, Any] = {
    "records": [],
    "last_sync_time": None,
    "last_sync_timestamp": 0.0,
    "total_records": 0,
    "total_markets": 0,
    "total_commodities": 0,
    "all_commodities": [],
    "all_states": [],
    "all_districts": [],
    "all_markets": [],
    "is_syncing": False,
    "sync_error": None,
    "source": "eNAM (data.gov.in)",
}

_STORE_LOCK = threading.RLock()
CACHE_TTL_SECONDS = 3600  # 1 hour


def _infer_category(commodity_name: str) -> str:
    """Infer produce category from commodity name."""
    c = (commodity_name or "").lower()
    if any(k in c for k in ("tomato", "onion", "potato", "chilli", "brinjal", "cabbage", "cauliflower",
                           "gourd", "cucumber", "carrot", "radish", "pea", "beans", "okra", "bhindi",
                           "capsicum", "garlic", "ginger", "drumstick", "yam", "spinach", "amaranthus")):
        return "vegetables"
    if any(k in c for k in ("wheat", "rice", "paddy", "maize", "bajra", "jowar", "ragi", "barley", "grain")):
        return "grains"
    if any(k in c for k in ("apple", "banana", "mango", "orange", "grape", "papaya", "pomegranate",
                           "lemon", "lime", "guava", "watermelon", "sweet corn")):
        return "fruits"
    if any(k in c for k in ("turmeric", "coriander", "cumin", "methi", "chilli", "pepper", "cardamom", "clove")):
        return "spices"
    if any(k in c for k in ("soybean", "mustard", "groundnut", "sunflower", "sesame", "castor", "linseed")):
        return "oilseeds"
    if any(k in c for k in ("gram", "chana", "arhar", "tur", "moong", "urad", "masoor", "pulse", "lentil")):
        return "pulses"
    return "vegetables"


def _format_record(row: dict, index: int) -> dict:
    """Transform a raw data.gov.in record into standard FairFarm format."""
    commodity = (row.get("commodity") or "Produce").strip()
    market = (row.get("market") or "APMC Market").strip()
    state = (row.get("state") or "India").strip()
    district = (row.get("district") or "").strip()
    variety = (row.get("variety") or "FAQ").strip()
    grade = (row.get("grade") or "FAQ").strip()
    arrival_date = (row.get("arrival_date") or "").strip()

    try:
        min_q = float(row.get("min_price") or 0)
    except (TypeError, ValueError):
        min_q = 0.0
    try:
        max_q = float(row.get("max_price") or 0)
    except (TypeError, ValueError):
        max_q = 0.0
    try:
        modal_q = float(row.get("modal_price") or 0)
    except (TypeError, ValueError):
        modal_q = 0.0

    # Scale: prices reported in quintal (100 kg)
    modal_kg = round(modal_q / 100.0, 2) if modal_q > 0 else 0.0
    min_kg = round(min_q / 100.0, 2) if min_q > 0 else modal_kg
    max_kg = round(max_q / 100.0, 2) if max_q > 0 else modal_kg

    return {
        "id": f"enam-{index}-{commodity.lower().replace(' ', '-')}-{market.lower().replace(' ', '-')}",
        "commodity": commodity,
        "variety": variety,
        "grade": grade,
        "category": _infer_category(commodity),
        "state": state,
        "district": district,
        "market_name": market,
        "min_price": min_kg,
        "max_price": max_kg,
        "modal_price": modal_kg,
        "min_price_quintal": min_q,
        "max_price_quintal": max_q,
        "modal_price_quintal": modal_q,
        "unit": "kg",
        "daily_change_percent": 0.0,
        "arrivals_quintal": 0,
        "arrival_date": arrival_date or datetime.now(IST).strftime("%d/%m/%Y"),
        "trend": "stable",
        "source": "eNAM",
    }


def _save_to_disk(payload: dict) -> None:
    """Save synchronized data to disk cache."""
    try:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        with open(CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        logger.info("Saved %d eNAM records to %s", len(payload.get("records", [])), CACHE_FILE)
    except Exception as exc:
        logger.warning("Failed saving eNAM cache to disk: %s", exc)


def _load_from_disk() -> bool:
    """Load cached eNAM data from disk if available."""
    if not CACHE_FILE.exists():
        return False
    try:
        with open(CACHE_FILE, "r", encoding="utf-8") as f:
            payload = json.load(f)
        records = payload.get("records", [])
        if not records:
            return False

        with _STORE_LOCK:
            _CENTRAL_STORE["records"] = records
            _CENTRAL_STORE["last_sync_time"] = payload.get("last_sync_time")
            _CENTRAL_STORE["last_sync_timestamp"] = payload.get("last_sync_timestamp", 0.0)
            _CENTRAL_STORE["total_records"] = len(records)
            _rebuild_metadata_unlocked()

        logger.info("Loaded %d eNAM records from disk cache", len(records))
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

    for r in records:
        if r.get("commodity"):
            comms.add(r["commodity"])
        if r.get("state"):
            states.add(r["state"])
        if r.get("district"):
            districts.add(r["district"])
        if r.get("market_name"):
            markets.add(r["market_name"])

    _CENTRAL_STORE["total_commodities"] = len(comms)
    _CENTRAL_STORE["total_markets"] = len(markets)
    _CENTRAL_STORE["all_commodities"] = sorted(comms)
    _CENTRAL_STORE["all_states"] = sorted(states)
    _CENTRAL_STORE["all_districts"] = sorted(districts)
    _CENTRAL_STORE["all_markets"] = sorted(markets)


def sync_enam_data(force: bool = False, max_pages: int = 5, page_size: int = 500) -> Dict[str, Any]:
    """Fetch complete crop and mandi price records from eNAM / data.gov.in.

    Paginates to retrieve all available commodity records, then stores
    them in-memory and on-disk for both Current Price UI and SVS Chatbot.
    """
    now = time.time()
    with _STORE_LOCK:
        if _CENTRAL_STORE["is_syncing"]:
            return {
                "status": "sync_in_progress",
                "total_records": _CENTRAL_STORE["total_records"],
                "last_sync_time": _CENTRAL_STORE["last_sync_time"],
            }
        if not force and _CENTRAL_STORE["records"] and (now - _CENTRAL_STORE["last_sync_timestamp"]) < CACHE_TTL_SECONDS:
            return {
                "status": "cached",
                "total_records": _CENTRAL_STORE["total_records"],
                "last_sync_time": _CENTRAL_STORE["last_sync_time"],
            }
        _CENTRAL_STORE["is_syncing"] = True

    api_key = (settings.mandi_api_key or "").strip()
    if not api_key:
        with _STORE_LOCK:
            _CENTRAL_STORE["is_syncing"] = False
            _CENTRAL_STORE["sync_error"] = "API key missing"
        return {"status": "error", "message": "API key missing in environment"}

    headers = {"User-Agent": USER_AGENT}
    all_raw_records: List[dict] = []
    offset = 0

    try:
        for page in range(max_pages):
            params = {
                "api-key": api_key,
                "format": "json",
                "limit": page_size,
                "offset": offset,
            }
            try:
                resp = requests.get(MANDI_API_URL, params=params, headers=headers, timeout=12)
                resp.raise_for_status()
                data = resp.json()
                records = data.get("records", [])
                if not records:
                    break
                all_raw_records.extend(records)
                offset += len(records)
                # If we received fewer records than requested, we reached the end
                if len(records) < page_size:
                    break
            except (requests.Timeout, requests.ConnectionError, requests.HTTPError) as err:
                logger.warning("eNAM pagination failed at page %d (offset %d): %s", page, offset, err)
                break

        if all_raw_records:
            # Deduplicate by (commodity, market, state, arrival_date)
            seen_keys: Set[Tuple[str, str, str, str]] = set()
            formatted: List[dict] = []
            for idx, raw in enumerate(all_raw_records):
                c = (raw.get("commodity") or "").strip()
                m = (raw.get("market") or "").strip()
                s = (raw.get("state") or "").strip()
                d = (raw.get("arrival_date") or "").strip()
                key = (c.lower(), m.lower(), s.lower(), d)
                if key in seen_keys:
                    continue
                seen_keys.add(key)
                formatted.append(_format_record(raw, idx))

            now_str = datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST")
            with _STORE_LOCK:
                _CENTRAL_STORE["records"] = formatted
                _CENTRAL_STORE["total_records"] = len(formatted)
                _CENTRAL_STORE["last_sync_time"] = now_str
                _CENTRAL_STORE["last_sync_timestamp"] = now
                _CENTRAL_STORE["sync_error"] = None
                _rebuild_metadata_unlocked()

            # Save to disk
            _save_to_disk({
                "records": formatted,
                "last_sync_time": now_str,
                "last_sync_timestamp": now,
            })

            logger.info("eNAM synchronization completed with %d records", len(formatted))
            return {
                "status": "success",
                "total_records": len(formatted),
                "total_commodities": _CENTRAL_STORE["total_commodities"],
                "total_markets": _CENTRAL_STORE["total_markets"],
                "last_sync_time": now_str,
            }

    except Exception as exc:
        logger.warning("eNAM sync error: %s", exc)
        with _STORE_LOCK:
            _CENTRAL_STORE["sync_error"] = str(exc)
    finally:
        with _STORE_LOCK:
            _CENTRAL_STORE["is_syncing"] = False

    return {
        "status": "fallback",
        "total_records": _CENTRAL_STORE["total_records"],
        "last_sync_time": _CENTRAL_STORE["last_sync_time"],
    }


def ensure_enam_data_loaded() -> None:
    """Ensure data is loaded on startup from disk or fetched in background."""
    with _STORE_LOCK:
        if _CENTRAL_STORE["records"]:
            return

    # Try loading disk cache first
    loaded = _load_from_disk()
    if not loaded:
        # Start a thread to fetch live data without blocking startup
        t = threading.Thread(target=sync_enam_data, kwargs={"force": True}, daemon=True)
        t.start()


# Initialize on import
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
    sort_by: Optional[str] = "commodity",  # "commodity", "modal_price", "arrival_date", "market"
    sort_order: Optional[str] = "asc",     # "asc" or "desc"
    page: int = 1,
    page_size: int = 50,
) -> Dict[str, Any]:
    """Retrieve filtered, sorted, paginated eNAM records."""
    ensure_enam_data_loaded()

    with _STORE_LOCK:
        records = list(_CENTRAL_STORE["records"])
        last_sync = _CENTRAL_STORE["last_sync_time"]
        is_live = not bool(_CENTRAL_STORE["sync_error"])

    # Filtering
    if state and state.lower() != "all":
        records = [r for r in records if r.get("state", "").lower() == state.lower()]

    if district and district.lower() != "all":
        records = [r for r in records if r.get("district", "").lower() == district.lower()]

    if market and market.lower() != "all":
        records = [r for r in records if r.get("market_name", "").lower() == market.lower()]

    if category and category.lower() != "all":
        records = [r for r in records if r.get("category", "").lower() == category.lower()]

    if min_price is not None:
        records = [r for r in records if r.get("modal_price", 0) >= min_price]

    if max_price is not None:
        records = [r for r in records if r.get("modal_price", 0) <= max_price]

    if search:
        q = search.lower().strip()
        records = [
            r for r in records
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
        records.sort(key=lambda x: x.get("arrival_date", ""), reverse=reverse)
    elif sort_by == "market":
        records.sort(key=lambda x: x.get("market_name", "").lower(), reverse=reverse)
    else:
        records.sort(key=lambda x: (x.get("commodity", "").lower(), x.get("market_name", "").lower()), reverse=reverse)

    total_filtered = len(records)
    total_pages = max(1, (total_filtered + page_size - 1) // page_size) if page_size > 0 else 1
    start_idx = (page - 1) * page_size
    end_idx = start_idx + page_size
    paged_records = records[start_idx:end_idx] if page_size > 0 else records

    # Unique markets and commodities covered in filtered set
    markets_count = len({r.get("market_name") for r in records})
    commodities_count = len({r.get("commodity") for r in records})

    return {
        "records": paged_records,
        "total_records": total_filtered,
        "total_pages": total_pages,
        "current_page": page,
        "page_size": page_size,
        "markets_covered": markets_count,
        "commodities_covered": commodities_count,
        "last_sync_time": last_sync,
        "source": "eNAM",
        "is_live": is_live,
    }


def query_enam_for_crops(
    crops: List[str],
    state: Optional[str] = None,
    district: Optional[str] = None,
    market: Optional[str] = None,
    limit: int = 15,
) -> Dict[str, List[dict]]:
    """Retrieve eNAM market records for one or more specific crops."""
    ensure_enam_data_loaded()

    with _STORE_LOCK:
        all_records = list(_CENTRAL_STORE["records"])

    results: Dict[str, List[dict]] = {}

    for crop in crops:
        c_clean = crop.lower().strip()
        matched = []
        for r in all_raw_record_match(all_records, c_clean):
            if state and state.lower() != "all" and r.get("state", "").lower() != state.lower():
                continue
            if district and district.lower() != "all" and r.get("district", "").lower() != district.lower():
                continue
            if market and market.lower() != "all" and market.lower() not in r.get("market_name", "").lower():
                continue
            matched.append(r)

        matched.sort(key=lambda x: x.get("modal_price", 0), reverse=True)
        results[crop] = matched[:limit]

    return results


def all_raw_record_match(records: List[dict], crop_clean: str) -> List[dict]:
    """Helper to match a crop name against records (exact word or substring)."""
    return [
        r for r in records
        if crop_clean == r.get("commodity", "").lower()
        or crop_clean in r.get("commodity", "").lower()
    ]


def get_enam_metadata() -> Dict[str, Any]:
    """Return available states, districts, markets, and commodities."""
    ensure_enam_data_loaded()
    with _STORE_LOCK:
        return {
            "total_records": _CENTRAL_STORE["total_records"],
            "total_commodities": _CENTRAL_STORE["total_commodities"],
            "total_markets": _CENTRAL_STORE["total_markets"],
            "all_commodities": list(_CENTRAL_STORE["all_commodities"]),
            "all_states": list(_CENTRAL_STORE["all_states"]),
            "last_sync_time": _CENTRAL_STORE["last_sync_time"],
            "source": "eNAM",
        }
