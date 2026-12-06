"""FairFarm FastAPI Backend Application Entrypoint.

Agricultural direct marketplace platform with NetProfit analysis,
shared transport pooling, e-NAM market synchronization, and multilingual voice capabilities.
"""

import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from supabase import acreate_client

from app.config import settings
from app.routers import auth, offers, orders, produce, transport, voice, prices
from app.services.enam_central_service import set_supabase_client, sync_enam_data

logger = logging.getLogger(__name__)


async def _periodic_enam_sync_loop(interval_seconds: int) -> None:
    """Periodically refresh e-NAM market data in the background without blocking startup."""
    while True:
        try:
            await asyncio.sleep(interval_seconds)
            await asyncio.to_thread(sync_enam_data, force=False)
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.warning("Periodic e-NAM sync warning: %s", exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager to initialize Supabase client and e-NAM scheduler."""
    # Strip stray spaces/newlines that often sneak in when pasting keys into dashboards
    key = "".join((settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_ANON_KEY or "").split())
    supabase_url = "".join((settings.SUPABASE_URL or "").split()).rstrip("/")
    if key and key not in ("your-anon-key-here", "your-service-role-key-here", ""):
        try:
            app.state.supabase = await acreate_client(supabase_url, key)
            set_supabase_client(app.state.supabase)
        except Exception as exc:
            print(f"Notice: Supabase client initialization warning: {exc}")
            app.state.supabase = None
    else:
        print("Notice: No live Supabase credentials configured. Running with local e-NAM SQLite/cache mode.")
        app.state.supabase = None

    sync_interval = max(300, int(getattr(settings, "ENAM_SYNC_INTERVAL_SECONDS", 3600) or 3600))
    sync_task = asyncio.create_task(_periodic_enam_sync_loop(sync_interval))
    try:
        yield
    finally:
        sync_task.cancel()
        try:
            await sync_task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title="FairFarm API",
    description="Fair, transparent agricultural marketplace for Indian farmers and buyers. Currency: INR (₹).",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS Middleware (supports explicit origins + Vercel preview/production regex)
cors_kwargs = {
    "allow_origins": settings.cors_origins_list,
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if settings.CORS_ORIGIN_REGEX and settings.CORS_ORIGIN_REGEX.strip():
    cors_kwargs["allow_origin_regex"] = settings.CORS_ORIGIN_REGEX.strip()

app.add_middleware(CORSMiddleware, **cors_kwargs)


# Collection routes are declared as "/" (e.g. /api/produce/), but the frontend
# calls them without the trailing slash. FastAPI would answer with a 307 redirect
# to the backend's own domain, and browsers drop the Authorization header when
# following a redirect to another site, so logged-in requests failed with 401.
# Serve both forms directly instead of redirecting.
_SLASH_COLLECTIONS = {"/api/produce", "/api/offers", "/api/orders"}


class _CollectionSlashMiddleware:
    def __init__(self, asgi_app):
        self.app = asgi_app

    async def __call__(self, scope, receive, send):
        if scope.get("type") == "http" and scope.get("path") in _SLASH_COLLECTIONS:
            scope = dict(scope)
            scope["path"] = scope["path"] + "/"
            if scope.get("raw_path"):
                scope["raw_path"] = scope["raw_path"] + b"/"
        await self.app(scope, receive, send)


app.add_middleware(_CollectionSlashMiddleware)

# Include All Routers under /api/ prefix
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication & Profiles"])
app.include_router(produce.router, prefix="/api/produce", tags=["Produce Listings"])
app.include_router(offers.router, prefix="/api/offers", tags=["Offers & NetProfit"])
app.include_router(orders.router, prefix="/api/orders", tags=["Orders"])
app.include_router(transport.router, prefix="/api/transport", tags=["Shared Transport"])
app.include_router(voice.router, prefix="/api/voice", tags=["Voice & TTS"])
app.include_router(prices.router, prefix="/api/prices", tags=["Agricultural Market Prices & Predictions"])


@app.get(
    "/health",
    summary="Health check endpoint",
    tags=["System"],
)
async def health_check():
    """Health check endpoint to verify backend service availability."""
    return {
        "status": "ok",
        "service": "FairFarm API",
        "version": "1.0.0",
        "currency": "INR (₹)",
    }
