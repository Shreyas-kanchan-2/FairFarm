"""Configuration module for FairFarm backend."""

import os
import re
from typing import List, Optional
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    # Supabase Configuration
    SUPABASE_URL: str = Field(
        default="https://your-project.supabase.co",
        description="Supabase project URL",
    )
    SUPABASE_ANON_KEY: str = Field(
        default="",
        description="Supabase anonymous public API key",
    )
    SUPABASE_SERVICE_ROLE_KEY: str = Field(
        default="",
        description="Supabase service role secret API key for admin operations",
    )

    # ElevenLabs Voice AI
    ELEVENLABS_API_KEY: Optional[str] = Field(
        default=None,
        description="ElevenLabs API key for Text-to-Speech",
    )
    ELEVENLABS_VOICE_ID: str = Field(
        default="21m00Tcm4TlvDq8ikWAM",
        description="Default ElevenLabs Voice ID (Rachel)",
    )

    # Real-Time Agricultural Market Data / e-NAM (data.gov.in Agmarknet API)
    DATA_GOV_API_KEY: Optional[str] = Field(
        default=None,
        description="API key from data.gov.in for daily mandi commodity prices",
    )
    DATA_GOV_IN_API_KEY: Optional[str] = Field(
        default=None,
        description="Alias for DATA_GOV_API_KEY for live Agmarknet mandi prices",
    )
    ENAM_SYNC_INTERVAL_SECONDS: int = Field(
        default=3600,
        description="Automatic background sync interval in seconds (default: 1 hour)",
    )

    @property
    def mandi_api_key(self) -> Optional[str]:
        """Return whichever data.gov.in API key is configured."""
        return self.DATA_GOV_API_KEY or self.DATA_GOV_IN_API_KEY

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Application & CORS
    BACKEND_PORT: int = Field(default=8000, description="Port for backend server")
    CORS_ORIGINS: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        description="Comma-separated list of allowed CORS origins",
    )
    CORS_ORIGIN_REGEX: Optional[str] = Field(
        default=r"https://.*\.vercel\.app",
        description="Optional regex for allowed CORS origins (e.g. Vercel preview & production deployments)",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        """Return CORS origins as a trimmed list of strings."""
        if not self.CORS_ORIGINS:
            return []
        return [
            origin.strip().rstrip("/")
            for origin in self.CORS_ORIGINS.split(",")
            if origin.strip()
        ]


settings = Settings()

MANDI_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070"

# data.gov.in only accepts connections from Indian networks. When the backend is
# hosted outside India (e.g. Render), set DATA_GOV_API_URL to a relay running in
# India (see frontend/api/datagov-relay.js) and DATA_GOV_RELAY_TOKEN to its token.
_DEFAULT_MANDI_API_URL = f"https://api.data.gov.in/resource/{MANDI_RESOURCE_ID}"
_configured_mandi_url = "".join(os.getenv("DATA_GOV_API_URL", "").split())
if _configured_mandi_url and not _configured_mandi_url.lower().startswith(("http://", "https://")):
    # Guard against a key pasted into the URL field: ignore it rather than break syncing
    print("Warning: DATA_GOV_API_URL is not a URL (did a key get pasted there?); using data.gov.in directly.")
    _configured_mandi_url = ""
MANDI_API_URL = _configured_mandi_url or _DEFAULT_MANDI_API_URL
DATA_GOV_RELAY_TOKEN = os.getenv("DATA_GOV_RELAY_TOKEN", "").strip()


def mandi_request_headers(extra: Optional[dict] = None) -> dict:
    """Headers for data.gov.in calls, adding the relay token when configured."""
    headers = dict(extra or {})
    if DATA_GOV_RELAY_TOKEN:
        headers["X-Relay-Token"] = DATA_GOV_RELAY_TOKEN
    return headers


_SECRET_PARAM_RE = re.compile(r"(api[-_]?key=)[^&\s'\"]+", re.IGNORECASE)
# data.gov.in keys are 56 hex characters; hide any that appear in messages
_DATA_GOV_KEY_RE = re.compile(r"\b[0-9a-f]{56}\b", re.IGNORECASE)


def redact_secrets(text: Optional[str]) -> Optional[str]:
    """Hide API keys in error messages before they are logged or shown to users."""
    if not text:
        return text
    text = _SECRET_PARAM_RE.sub(r"\1***", str(text))
    text = _DATA_GOV_KEY_RE.sub("***", text)
    key = (settings.mandi_api_key or "").strip()
    if key:
        text = text.replace(key, "***")
    return text
