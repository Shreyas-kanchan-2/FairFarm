"""End-to-end verification tests for centralized e-NAM integration & SVS AI Chatbot."""

import time
from fastapi.testclient import TestClient

from app.main import app
from app.services import enam_central_service as ecs

client = TestClient(app)


def test_enam_full_dataset_loaded_and_metadata():
    """Verify full e-NAM dataset is loaded with broad crop & market coverage."""
    resp = client.get("/api/prices/metadata")
    assert resp.status_code == 200
    meta = resp.json()
    assert meta["total_records"] > 1000
    assert meta["total_commodities"] > 100
    assert meta["total_markets"] > 200
    assert len(meta["all_states"]) > 10
    assert len(meta["all_districts"]) > 50
    assert meta["source"] == "eNAM"


def test_enam_cascading_metadata_filters():
    """Verify state/district cascading filters in /api/prices/metadata."""
    resp = client.get("/api/prices/metadata", params={"state": "Karnataka"})
    assert resp.status_code == 200
    meta = resp.json()
    assert len(meta["all_districts"]) >= 1
    assert len(meta["all_markets"]) >= 1


def test_current_prices_search_filter_sort_and_pagination():
    """Verify Current Price endpoint supports search, state, sort, and pagination without fake fallback."""
    # Search tomato
    r_tomato = client.get("/api/prices/current", params={"search": "tomato", "page_size": 50})
    assert r_tomato.status_code == 200
    d_tomato = r_tomato.json()
    assert d_tomato["total_records"] > 0
    assert all("tomato" in rec["commodity"].lower() or "tomato" in rec["market_name"].lower() for rec in d_tomato["records"])

    # Filter Karnataka
    r_ka = client.get("/api/prices/current", params={"state": "Karnataka", "page_size": 25})
    assert r_ka.status_code == 200
    d_ka = r_ka.json()
    assert d_ka["total_records"] > 0
    assert all(rec["state"].lower() == "karnataka" for rec in d_ka["records"])

    # Sort descending by modal_price
    r_sort = client.get(
        "/api/prices/current",
        params={"search": "onion", "sort_by": "modal_price", "sort_order": "desc", "page_size": 20},
    )
    assert r_sort.status_code == 200
    modals = [rec["modal_price"] for rec in r_sort.json()["records"]]
    assert modals == sorted(modals, reverse=True)

    # Unavailable crop search must return empty records, NOT fabricated fallback
    r_none = client.get("/api/prices/current", params={"search": "Dragon Fruit XYZ 999"})
    assert r_none.status_code == 200
    d_none = r_none.json()
    assert d_none["total_records"] == 0
    assert d_none["records"] == []


def test_svs_chatbot_single_and_multi_crop_queries():
    """Verify SVS chatbot returns only requested crop(s) using centralized eNAM data."""
    # Single crop
    r1 = client.post("/api/prices/chat", json={"query": "What is the current price of tomato?"})
    assert r1.status_code == 200
    b1 = r1.json()
    assert b1["commodity"] == "Tomato"
    assert "eNAM" in b1["response"]
    assert "Onion" not in b1["response"]

    # Three crops
    r3 = client.post(
        "/api/prices/chat",
        json={"query": "Tell me the current prices of tomato, onion and potato"},
    )
    assert r3.status_code == 200
    b3 = r3.json()
    assert "Tomato" in b3["response"]
    assert "Onion" in b3["response"]
    assert "Potato" in b3["response"]
    assert "Wheat" not in b3["response"]


def test_svs_chatbot_location_and_market_filtering():
    """Verify SVS filters by state and mandi/district accurately."""
    r_ka = client.post(
        "/api/prices/chat",
        json={"query": "What is the current tomato price in Karnataka?"},
    )
    assert r_ka.status_code == 200
    assert "Karnataka" in r_ka.json()["response"]

    # Find an actual Karnataka tomato market from current endpoint to test market-specific query
    ka_tomato = client.get("/api/prices/current", params={"search": "tomato", "state": "Karnataka"}).json()
    if ka_tomato["records"]:
        sample_rec = ka_tomato["records"][0]
        dist_or_mkt = sample_rec["district"] or sample_rec["market_name"]
        r_mkt = client.post(
            "/api/prices/chat",
            json={"query": f"What is the current tomato price in {dist_or_mkt} market?"},
        )
        assert r_mkt.status_code == 200
        resp_text = r_mkt.json()["response"]
        assert str(sample_rec["modal_price"]) in resp_text


def test_svs_chatbot_all_crops_paginated_and_unavailable():
    """Verify SVS supports paginated all-crops listing and rejects unavailable crops honestly."""
    r_p1 = client.post("/api/prices/chat", json={"query": "Show me all available crop prices"})
    assert r_p1.status_code == 200
    assert "Page 1 of" in r_p1.json()["response"]

    r_p2 = client.post("/api/prices/chat", json={"query": "all crop prices page 2"})
    assert r_p2.status_code == 200
    assert "Page 2 of" in r_p2.json()["response"]
    assert r_p2.json()["response"] != r_p1.json()["response"]

    r_unavail = client.post("/api/prices/chat", json={"query": "What is the current price of dragon fruit?"})
    assert r_unavail.status_code == 200
    text = r_unavail.json()["response"]
    assert "couldn't find" in text.lower()
    assert "Dragon Fruit" in text


def test_svs_chatbot_comparison_and_profit_advisory():
    """Verify SVS compares actual mandis and distinguishes min, max, and modal prices."""
    r_cmp = client.post(
        "/api/prices/chat",
        json={"query": "Which mandi offers the highest modal price for potato?"},
    )
    assert r_cmp.status_code == 200
    text = r_cmp.json()["response"]
    assert "Highest Modal Price" in text
    assert "Highest Maximum Price" in text
    assert "Highest Minimum Price" in text
    assert "does not guarantee" in text.lower()


def test_current_ui_and_svs_data_consistency():
    """Verify Current Price endpoint and SVS chatbot return identical modal price for top Tomato mandi."""
    cur = client.get(
        "/api/prices/current",
        params={"search": "Tomato", "sort_by": "modal_price", "sort_order": "desc", "page_size": 5},
    ).json()
    top_tomato = next(r for r in cur["records"] if r["commodity"].lower() == "tomato")

    chat = client.post("/api/prices/chat", json={"query": "What is the current price of tomato?"}).json()
    assert top_tomato["market_name"] in chat["response"]
    assert str(top_tomato["modal_price"]) in chat["response"]
    assert top_tomato["arrival_date"] in chat["response"]


def test_stale_data_transparency_and_sync_auth():
    """Verify stale/error state is surfaced honestly and /sync enforces auth + cooldown."""
    # Sync without Authorization header must fail with 401
    r_no_auth = client.post("/api/prices/sync")
    assert r_no_auth.status_code == 401

    # Sync with Authorization header either succeeds, respects cooldown, or falls back safely offline
    r_auth = client.post("/api/prices/sync", headers={"Authorization": "Bearer demo-token"})
    assert r_auth.status_code == 200
    assert r_auth.json()["status"] in ("rate_limited", "success", "sync_in_progress", "cached", "stale_fallback")

    # Test 60s cooldown explicitly and stale_error transparency
    with ecs._STORE_LOCK:
        orig_err = ecs._CENTRAL_STORE["sync_error"]
        orig_ts = ecs._CENTRAL_STORE["last_sync_timestamp"]
        ecs._CENTRAL_STORE["last_sync_timestamp"] = time.time()
    try:
        r_cool = client.post("/api/prices/sync", headers={"Authorization": "Bearer demo-token"})
        assert r_cool.status_code == 200
        assert r_cool.json()["status"] == "rate_limited"

        with ecs._STORE_LOCK:
            ecs._CENTRAL_STORE["sync_error"] = "Simulated upstream timeout"
        stale_res = client.get("/api/prices/current", params={"search": "tomato", "page_size": 5}).json()
        assert stale_res["is_live"] is False
        assert stale_res["is_stale"] is True
        assert "Simulated upstream timeout" in (stale_res.get("sync_error") or "")
        assert len(stale_res["records"]) > 0  # still serves last known good records!
    finally:
        with ecs._STORE_LOCK:
            ecs._CENTRAL_STORE["sync_error"] = orig_err
            ecs._CENTRAL_STORE["last_sync_timestamp"] = orig_ts


def test_enam_history_and_state_aliases():
    """Verify historical archive endpoint and state alias filtering (e.g. Kerala -> Keralam)."""
    r_hist = client.get("/api/prices/history", params={"commodity": "Tomato", "limit": 10})
    assert r_hist.status_code == 200
    d_hist = r_hist.json()
    assert d_hist["count"] > 0
    assert all("tomato" in r["commodity"].lower() for r in d_hist["records"])

    # State alias: Kerala should match Keralam records
    r_kerala = client.get("/api/prices/current", params={"state": "Kerala", "page_size": 10})
    assert r_kerala.status_code == 200
    assert r_kerala.json()["total_records"] > 0


def test_svs_all_crop_prices_and_district_vs_market():
    """Verify SVS doesn't swallow 'all tomato prices' or fail on district/market name overlap."""
    r_all_tomato = client.post(
        "/api/prices/chat",
        json={"query": "Show me all tomato prices across mandis"},
    )
    assert r_all_tomato.status_code == 200
    assert r_all_tomato.json()["commodity"] == "Tomato"
    assert "Highest Modal Price" in r_all_tomato.json()["response"]

    # Multi-crop comparison summary
    r_multi = client.post(
        "/api/prices/chat",
        json={"query": "Compare prices of tomato and onion"},
    )
    assert r_multi.status_code == 200
    resp_text = r_multi.json()["response"]
    assert "Tomato" in resp_text
    assert "Onion" in resp_text
    assert "Highest Modal Price" in resp_text

    # Generic word "mandi" must NOT falsely filter by Himachal's "Mandi" district
    r_highest_wheat = client.post(
        "/api/prices/chat",
        json={"query": "Which mandi has the highest modal price for wheat?"},
    )
    assert r_highest_wheat.status_code == 200
    wheat_text = r_highest_wheat.json()["response"]
    assert "Highest Modal Price" in wheat_text
    assert "couldn't find" not in wheat_text.lower()


def test_enam_validation_and_upstream_failure_handling(monkeypatch):
    """Verify invalid zero-price records are rejected and upstream failure preserves cache safely."""
    assert ecs._format_record({"commodity": "Tomato", "market": "Pune APMC", "min_price": 0, "max_price": 0, "modal_price": 0}) is None
    valid = ecs._format_record({
        "commodity": "Tomato",
        "market": "Pune APMC",
        "state": "Maharashtra",
        "district": "Pune",
        "variety": "Local",
        "grade": "FAQ",
        "min_price": "2000",
        "max_price": "3000",
        "modal_price": "2500",
        "arrival_date": "02/12/2026",
    })
    assert valid is not None
    assert valid["modal_price"] == 25.0
    assert valid["price_unit"] == "Rs./Quintal"

    # Simulate upstream failure during forced sync with a fake API key
    with ecs._STORE_LOCK:
        orig_records = list(ecs._CENTRAL_STORE["records"])
        orig_err = ecs._CENTRAL_STORE["sync_error"]
        orig_ts = ecs._CENTRAL_STORE["last_sync_timestamp"]

    def _boom(*args, **kwargs):
        raise ecs.requests.Timeout("Simulated 504/timeout from data.gov.in")

    monkeypatch.setattr(ecs.settings, "DATA_GOV_API_KEY", "test-dummy-key")
    monkeypatch.setattr(ecs.requests, "get", _boom)
    try:
        res = ecs.sync_enam_data(force=True, max_pages=1)
        assert res["status"] == "stale_fallback"
        assert res["is_live"] is False
        assert res["total_records"] == len(orig_records)
        cur = client.get("/api/prices/current", params={"page_size": 5}).json()
        assert cur["is_live"] is False
        assert cur["is_stale"] is True
        assert len(cur["records"]) == 5
    finally:
        with ecs._STORE_LOCK:
            ecs._CENTRAL_STORE["records"] = orig_records
            ecs._CENTRAL_STORE["sync_error"] = orig_err
            ecs._CENTRAL_STORE["last_sync_timestamp"] = orig_ts
            ecs._rebuild_metadata_unlocked()


def test_vercel_cors_headers_allowed():
    """Verify CORS allows deployed Vercel frontend origins."""
    resp = client.options(
        "/api/prices/current",
        headers={
            "Origin": "https://fairfarm-demo.vercel.app",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "https://fairfarm-demo.vercel.app"
