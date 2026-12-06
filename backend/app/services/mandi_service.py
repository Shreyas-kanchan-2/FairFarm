"""Service for fetching live mandi prices from data.gov.in (e-NAM / OGD)."""

import logging
import time
import requests
from app.config import MANDI_API_URL, mandi_request_headers, redact_secrets, settings

logger = logging.getLogger(__name__)

_CACHE: dict[str, tuple[float, list[dict]]] = {}
_TTL_SECONDS = 3600  # 1 hour cache

_STATE_OGD_ALIASES = {
    "kerala": "Keralam",
    "orissa": "Odisha",
    "delhi": "NCT of Delhi",
    "pondicherry": "Puducherry",
    "chhattisgarh": "Chattisgarh",
    "uttaranchal": "Uttarakhand",
}


def _title_case(value: str | None) -> str | None:
    """Normalize a filter value to Title Case for data.gov.in compatibility."""
    if not value or not value.strip():
        return None
    cleaned = value.strip()
    return _STATE_OGD_ALIASES.get(cleaned.lower(), cleaned.title())


def fetch_mandi_prices(
    state: str | None = None,
    district: str | None = None,
    commodity: str | None = None,
    limit: int = 50,
) -> list[dict]:
    """Fetch live mandi prices from data.gov.in with caching, retries, and graceful fallback.

    Returns a list of price records, or an empty list if the API is
    unreachable, times out, or returns no data.
    """
    state = _title_case(state)
    district = _title_case(district)
    commodity = _title_case(commodity)

    cache_key = f"{state or ''}|{district or ''}|{commodity or ''}|{limit}"
    now = time.time()

    if cache_key in _CACHE:
        cached_at, cached_rows = _CACHE[cache_key]
        if now - cached_at < _TTL_SECONDS:
            return cached_rows

    api_key = (settings.mandi_api_key or "").strip()
    if not api_key or api_key in ("your-data-gov-in-api-key", "your-api-key-here"):
        logger.warning("DATA_GOV_API_KEY is missing in environment — returning empty results")
        return []

    params = {
        "api-key": api_key,
        "format": "json",
        "limit": limit,
    }
    if state:
        params["filters[state]"] = state
    if district:
        params["filters[district]"] = district
    if commodity:
        params["filters[commodity]"] = commodity

    raw_records = None
    for attempt in range(2):
        try:
            response = requests.get(
                MANDI_API_URL,
                params=params,
                headers=mandi_request_headers({"User-Agent": "FairFarm-Backend/1.0"}),
                timeout=(6, 12),
            )
            if response.status_code == 429:
                time.sleep(1.5)
                continue
            response.raise_for_status()
            raw_records = response.json().get("records", [])
            break
        except requests.Timeout:
            logger.warning("data.gov.in mandi API timed out (attempt %d)", attempt + 1)
        except requests.ConnectionError:
            logger.warning("data.gov.in mandi API connection failed (attempt %d)", attempt + 1)
        except requests.HTTPError as exc:
            logger.warning("data.gov.in mandi API HTTP error %s", redact_secrets(str(exc)))
            break
        except Exception as exc:
            logger.warning("Unexpected error fetching mandi prices: %s", redact_secrets(str(exc)))
            break
        if attempt == 0:
            time.sleep(0.8)

    if not raw_records:
        return []

    formatted = []
    for row in raw_records:
        try:
            min_q = float(row.get("min_price") or 0)
            max_q = float(row.get("max_price") or 0)
            modal_q = float(row.get("modal_price") or 0)
        except (TypeError, ValueError):
            continue
        if min_q <= 0 and max_q <= 0 and modal_q <= 0:
            continue

        formatted.append({
            "state": row.get("state"),
            "district": row.get("district"),
            "market": row.get("market"),
            "commodity": row.get("commodity"),
            "variety": row.get("variety"),
            "grade": row.get("grade"),
            "arrival_date": row.get("arrival_date"),
            "min_price_quintal": min_q,
            "max_price_quintal": max_q,
            "modal_price_quintal": modal_q,
            "modal_price_per_kg": round(modal_q / 100, 2) if modal_q else 0,
        })

    _CACHE[cache_key] = (now, formatted)
    return formatted
