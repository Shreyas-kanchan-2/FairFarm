"""Centralized e-NAM / data.gov.in Agricultural Market Service.

Provides complete nationwide commodity mandi rate retrieval with:
- Full multi-page pagination to fetch ALL available commodities & mandis from eNAM.
- Background and on-demand synchronization with rate-limit cooldown.
- Disk and in-memory caching so Current Price UI and SVS AI Chatbot share
  the exact same authoritative source of truth.
- Transparent stale-data / error tracking (never labels cached data as live).
- Cascading metadata (states -> districts -> markets) and accurate crop queries.
"""

import json
import logging
import re
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

import requests
from app.config import MANDI_API_URL, settings

logger = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30))
CACHE_DIR = Path(__file__).resolve().parent.parent / "data"
CACHE_FILE = CACHE_DIR / "enam_prices_cache.json"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)

# In-memory store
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
CACHE_TTL_SECONDS = 3600  # 1 hour refresh interval
MANUAL_SYNC_COOLDOWN_SECONDS = 60  # Rate limit for manual refresh endpoint


def _infer_category(commodity_name: str) -> str:
    """Infer produce category from commodity name."""
    c = (commodity_name or "").lower()
    if any(
        k in c
        for k in (
            "turmeric", "coriander", "cumin", "methi", "pepper", "cardamom",
            "clove", "cinnamon", "nutmeg", "ginger", "garlic", "chilli", "chili",
            "tamarind", "ajwain", "fennel", "fenugreek", "saffron",
        )
    ):
        return "spices"
    if any(
        k in c
        for k in (
            "gram", "chana", "arhar", "tur", "moong", "urad", "masoor", "pulse",
            "lentil", "cowpea", "lobia", "kulthi", "horse gram", "green gram",
            "black gram", "bengal gram", "red gram", "peas cod", "matar",
        )
    ):
        return "pulses"
    if any(
        k in c
        for k in (
            "soybean", "soya", "mustard", "groundnut", "sunflower", "sesame",
            "til", "castor", "linseed", "safflower", "niger", "copra", "oilseed",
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
            "pomegranate", "lemon", "lime", "guava", "watermelon", "muskmelon",
            "pineapple", "sapota", "chikoo", "amla", "jackfruit", "pear",
            "plum", "peach", "litchi", "custard", "fig", "ber", "mosambi",
            "kinnow", "sweet lime", "coconut", "tender coconut", "strawberry",
        )
    ):
        return "fruits"
    if any(
        k in c
        for k in (
            "tomato", "onion", "potato", "brinjal", "cabbage", "cauliflower",
            "gourd", "cucumber", "carrot", "radish", "raddish", "pea", "beans",
            "okra", "bhindi", "capsicum", "drumstick", "yam", "spinach",
            "amaranthus", "beetroot", "pumpkin", "tinda", "turnip", "colacasia",
            "arbi", "knool", "chow", "avare", "cluster", "sponge", "ridge",
            "snake", "ashgourd", "parwal", "pointed", "coriander leaves",
            "mint", "curry leaves",
        )
    ):
        return "vegetables"
    return "other"


def _parse_price(value: Any) -> float:
    """Safely parse numeric price value; returns 0.0 if missing/invalid."""
    if value is None or value == "":
        return 0.0
    try:
        num = float(value)
        return num if num > 0 else 0.0
    except (TypeError, ValueError):
        return 0.0


def _format_record(row: dict, index: int) -> dict:
    """Transform a raw data.gov.in record into normalized FairFarm eNAM format."""
    commodity = (row.get("commodity") or "").strip()
    market = (row.get("market") or "").strip()
    state = (row.get("state") or "").strip()
    district = (row.get("district") or "").strip()
    variety = (row.get("variety") or "Standard").strip()
    grade = (row.get("grade") or "FAQ").strip()
    arrival_date = (row.get("arrival_date") or "").strip()

    min_q = _parse_price(row.get("min_price"))
    max_q = _parse_price(row.get("max_price"))
    modal_q = _parse_price(row.get("modal_price"))

    # eNAM/Agmarknet prices are reported per Quintal (100 kg)
    modal_kg = round(modal_q / 100.0, 2) if modal_q > 0 else 0.0
    min_kg = round(min_q / 100.0, 2) if min_q > 0 else 0.0
    max_kg = round(max_q / 100.0, 2) if max_q > 0 else 0.0

    slug_comm = re.sub(r"[^a-z0-9]+", "-", commodity.lower()).strip("-") or "crop"
    slug_mkt = re.sub(r"[^a-z0-9]+", "-", market.lower()).strip("-") or "mandi"

    return {
        "id": f"enam-{index}-{slug_comm}-{slug_mkt}",
        "commodity": commodity or "Unknown Commodity",
        "variety": variety,
        "grade": grade,
        "category": _infer_category(commodity),
        "state": state or "Unknown",
        "district": district,
        "market_name": market or "Unknown Market",
        "min_price": min_kg,
        "max_price": max_kg,
        "modal_price": modal_kg,
        "min_price_quintal": min_q,
        "max_price_quintal": max_q,
        "modal_price_quintal": modal_q,
        "unit": "kg",
        "price_unit": "Rs./Quintal (displayed as ₹/kg & ₹/q)",
        "daily_change_percent": 0.0,
        "arrivals_quintal": 0,
        "arrival_date": arrival_date or "Unavailable",
        "trend": "stable",
        "source": "eNAM",
    }


def _save_to_disk(payload: dict) -> None:
    """Save synchronized eNAM data to disk cache."""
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
            _CENTRAL_STORE["last_sync_timestamp"] = float(payload.get("last_sync_timestamp") or 0.0)
            _CENTRAL_STORE["source_updated_date"] = payload.get("source_updated_date")
            _CENTRAL_STORE["total_available_api"] = payload.get("total_available_api", len(records))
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
    max_pages: int = 20,
    page_size: int = 2500,
    respect_cooldown: bool = False,
) -> Dict[str, Any]:
    """Fetch complete crop and mandi price records from eNAM / data.gov.in.

    Paginates through ALL available pages until all records from the API
    (`total`) have been retrieved (up to `max_pages` safety cap), deduplicates
    records, and updates the centralized store + disk cache.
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
        if respect_cooldown and _CENTRAL_STORE["records"] and (now - last_ts) < MANUAL_SYNC_COOLDOWN_SECONDS:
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
    if not api_key:
        with _STORE_LOCK:
            _CENTRAL_STORE["is_syncing"] = False
            _CENTRAL_STORE["sync_error"] = "DATA_GOV_API_KEY missing in backend environment"
        return {
            "status": "error",
            "message": "e-NAM API key missing in backend environment",
            "total_records": _CENTRAL_STORE["total_records"],
            "last_sync_time": _CENTRAL_STORE["last_sync_time"],
            "is_live": False,
        }

    headers = {"User-Agent": USER_AGENT}
    all_raw_records: List[dict] = []
    offset = 0
    api_total = 0
    source_updated_date: Optional[str] = None
    last_error: Optional[str] = None

    try:
        for page in range(max_pages):
            params = {
                "api-key": api_key,
                "format": "json",
                "limit": page_size,
                "offset": offset,
            }
            page_records = None
            for attempt in range(2):
                try:
                    resp = requests.get(MANDI_API_URL, params=params, headers=headers, timeout=25)
                    if resp.status_code == 429:
                        logger.warning("eNAM API rate limited (429) at offset %d; backing off", offset)
                        time.sleep(2.0)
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
                    last_error = str(err)
                    logger.warning(
                        "eNAM page %d (offset %d, attempt %d) failed: %s",
                        page,
                        offset,
                        attempt + 1,
                        err,
                    )
                    if attempt == 0:
                        time.sleep(1.0)

            if page_records is None:
                # Failed both attempts on this page
                break
            if not page_records:
                break

            all_raw_records.extend(page_records)
            offset += len(page_records)

            if api_total > 0 and offset >= api_total:
                break
            if len(page_records) < page_size:
                break

        if all_raw_records:
            # Deduplicate by (commodity, market, state, variety, grade, arrival_date)
            seen_keys: Set[Tuple[str, str, str, str, str, str]] = set()
            formatted: List[dict] = []
            for idx, raw in enumerate(all_raw_records):
                if not isinstance(raw, dict):
                    continue
                c = (raw.get("commodity") or "").strip()
                m = (raw.get("market") or "").strip()
                s = (raw.get("state") or "").strip()
                v = (raw.get("variety") or "").strip()
                g = (raw.get("grade") or "").strip()
                d = (raw.get("arrival_date") or "").strip()
                if not c or not m:
                    continue
                key = (c.lower(), m.lower(), s.lower(), v.lower(), g.lower(), d)
                if key in seen_keys:
                    continue
                seen_keys.add(key)
                formatted.append(_format_record(raw, len(formatted)))

            if formatted:
                sync_ts = time.time()
                now_str = datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST")
                with _STORE_LOCK:
                    _CENTRAL_STORE["records"] = formatted
                    _CENTRAL_STORE["total_records"] = len(formatted)
                    _CENTRAL_STORE["total_available_api"] = api_total or len(formatted)
                    _CENTRAL_STORE["last_sync_time"] = now_str
                    _CENTRAL_STORE["last_sync_timestamp"] = sync_ts
                    _CENTRAL_STORE["source_updated_date"] = source_updated_date
                    # If we only got a tiny partial fraction due to mid-sync failure, note warning;
                    # otherwise clear sync_error
                    if api_total > 0 and len(all_raw_records) < api_total * 0.5 and last_error:
                        _CENTRAL_STORE["sync_error"] = f"Partial sync ({len(formatted)} records): {last_error}"
                    else:
                        _CENTRAL_STORE["sync_error"] = None
                    _rebuild_metadata_unlocked()

                _save_to_disk(
                    {
                        "records": formatted,
                        "last_sync_time": now_str,
                        "last_sync_timestamp": sync_ts,
                        "source_updated_date": source_updated_date,
                        "total_available_api": api_total or len(formatted),
                    }
                )

                logger.info(
                    "eNAM synchronization completed: %d records (%d commodities, %d markets)",
                    len(formatted),
                    _CENTRAL_STORE["total_commodities"],
                    _CENTRAL_STORE["total_markets"],
                )
                return {
                    "status": "success",
                    "total_records": len(formatted),
                    "total_commodities": _CENTRAL_STORE["total_commodities"],
                    "total_markets": _CENTRAL_STORE["total_markets"],
                    "last_sync_time": now_str,
                    "source_updated_date": source_updated_date,
                    "is_live": _CENTRAL_STORE["sync_error"] is None,
                }

        # Live fetch returned 0 records — preserve last known good cache and mark stale
        err_msg = last_error or "eNAM API returned no records"
        with _STORE_LOCK:
            _CENTRAL_STORE["sync_error"] = err_msg
            has_cached = len(_CENTRAL_STORE["records"]) > 0
        return {
            "status": "stale_fallback" if has_cached else "unavailable",
            "message": err_msg,
            "total_records": _CENTRAL_STORE["total_records"],
            "total_commodities": _CENTRAL_STORE["total_commodities"],
            "total_markets": _CENTRAL_STORE["total_markets"],
            "last_sync_time": _CENTRAL_STORE["last_sync_time"],
            "is_live": False,
        }

    except Exception as exc:
        logger.warning("Unexpected eNAM sync error: %s", exc)
        with _STORE_LOCK:
            _CENTRAL_STORE["sync_error"] = str(exc)
            has_cached = len(_CENTRAL_STORE["records"]) > 0
        return {
            "status": "stale_fallback" if has_cached else "unavailable",
            "message": str(exc),
            "total_records": _CENTRAL_STORE["total_records"],
            "last_sync_time": _CENTRAL_STORE["last_sync_time"],
            "is_live": False,
        }
    finally:
        with _STORE_LOCK:
            _CENTRAL_STORE["is_syncing"] = False


def _trigger_background_sync() -> None:
    """Kick off a non-blocking background sync if one is not already running."""
    with _STORE_LOCK:
        if _CENTRAL_STORE["is_syncing"]:
            return
    t = threading.Thread(target=sync_enam_data, kwargs={"force": True}, daemon=True)
    t.start()


def ensure_enam_data_loaded() -> None:
    """Ensure data is loaded on startup from disk and auto-refreshed if stale."""
    with _STORE_LOCK:
        has_records = bool(_CENTRAL_STORE["records"])
        stale = _is_cache_stale_unlocked()

    if not has_records:
        loaded = _load_from_disk()
        with _STORE_LOCK:
            stale = _is_cache_stale_unlocked()
        if not loaded or stale:
            _trigger_background_sync()
    elif stale:
        _trigger_background_sync()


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
        records = [r for r in records if r.get("state", "").lower() == state.lower()]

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
        "sync_error": sync_error,
    }


def _match_crop(commodity_value: str, crop_clean: str) -> int:
    """Return match priority (2=exact, 1=word-boundary match, 0=no match).

    Avoids false positives like 'apple' matching 'Pineapple' or 'gram' matching
    unrelated words while cleanly matching eNAM names like 'Bhindi(Ladies Finger)'
    or 'Paddy(Dhan)(Basmati)'.
    """
    comm_low = (commodity_value or "").lower().strip()
    if not comm_low or not crop_clean:
        return 0
    if comm_low == crop_clean:
        return 2
    # Normalize punctuation like parentheses/slashes to spaces for token matching
    normalized = re.sub(r"[/()\-]+", " ", comm_low)
    pattern = r"(?:^|\s)" + re.escape(crop_clean) + r"(?:$|\s)"
    if re.search(pattern, normalized):
        return 1
    # Also handle multi-word query where tokens appear in normalized name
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
                s_val = r.get("state", "").lower()
                if state.lower() not in s_val and s_val != state.lower():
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

        # Prefer exact commodity matches over partial matches when both exist,
        # and sort by modal_price descending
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
        "sync_error": sync_error,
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

        # Cascading districts & markets based on selected state / district
        scoped_for_districts = records
        if state and state.lower() != "all":
            scoped_for_districts = [
                r for r in records if r.get("state", "").lower() == state.lower()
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
            "sync_error": sync_error,
        }
