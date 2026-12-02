-- FairFarm e-NAM Market Prices, Historical Rates & Sync Metadata
-- Run this in your Supabase SQL Editor after 001_schema.sql, 002_rls_policies.sql, 003_functions.sql

-- ============================================================
-- 1. CURRENT / LATEST e-NAM MARKET PRICES TABLE
-- Deduplicated by (commodity, market_name, state, variety, grade, arrival_date)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.enam_market_prices (
    id TEXT PRIMARY KEY,
    record_key TEXT NOT NULL UNIQUE,
    commodity TEXT NOT NULL,
    variety TEXT NOT NULL DEFAULT 'Standard',
    grade TEXT NOT NULL DEFAULT 'FAQ',
    category TEXT NOT NULL DEFAULT 'other',
    state TEXT NOT NULL,
    district TEXT NOT NULL DEFAULT '',
    market_name TEXT NOT NULL,
    min_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    max_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    modal_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    min_price_quintal NUMERIC(12,2) NOT NULL DEFAULT 0,
    max_price_quintal NUMERIC(12,2) NOT NULL DEFAULT 0,
    modal_price_quintal NUMERIC(12,2) NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT 'kg',
    price_unit TEXT NOT NULL DEFAULT 'Rs./Quintal',
    arrival_date TEXT NOT NULL,
    arrival_date_iso DATE,
    source TEXT NOT NULL DEFAULT 'eNAM',
    source_updated_date TEXT,
    last_synced_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- 2. HISTORICAL e-NAM PRICE ARCHIVE TABLE
-- Retains daily price snapshots per commodity/mandi/variety/grade/arrival_date
-- ============================================================
CREATE TABLE IF NOT EXISTS public.enam_price_history (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    record_key TEXT NOT NULL UNIQUE,
    commodity TEXT NOT NULL,
    variety TEXT NOT NULL DEFAULT 'Standard',
    grade TEXT NOT NULL DEFAULT 'FAQ',
    category TEXT NOT NULL DEFAULT 'other',
    state TEXT NOT NULL,
    district TEXT NOT NULL DEFAULT '',
    market_name TEXT NOT NULL,
    min_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    max_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    modal_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    min_price_quintal NUMERIC(12,2) NOT NULL DEFAULT 0,
    max_price_quintal NUMERIC(12,2) NOT NULL DEFAULT 0,
    modal_price_quintal NUMERIC(12,2) NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT 'kg',
    price_unit TEXT NOT NULL DEFAULT 'Rs./Quintal',
    arrival_date TEXT NOT NULL,
    arrival_date_iso DATE,
    source TEXT NOT NULL DEFAULT 'eNAM',
    recorded_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- 3. e-NAM SYNC METADATA TABLE
-- Tracks latest sync status, counts, and upstream errors
-- ============================================================
CREATE TABLE IF NOT EXISTS public.enam_sync_metadata (
    id TEXT PRIMARY KEY DEFAULT 'default',
    last_sync_time TEXT,
    last_sync_timestamp DOUBLE PRECISION DEFAULT 0,
    source_updated_date TEXT,
    total_available_api INTEGER DEFAULT 0,
    total_records INTEGER DEFAULT 0,
    total_commodities INTEGER DEFAULT 0,
    total_markets INTEGER DEFAULT 0,
    sync_error TEXT,
    source TEXT NOT NULL DEFAULT 'eNAM (data.gov.in)',
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Indexes for fast filtering and historical queries
CREATE INDEX IF NOT EXISTS idx_enam_prices_commodity ON public.enam_market_prices(commodity);
CREATE INDEX IF NOT EXISTS idx_enam_prices_state ON public.enam_market_prices(state);
CREATE INDEX IF NOT EXISTS idx_enam_prices_district ON public.enam_market_prices(district);
CREATE INDEX IF NOT EXISTS idx_enam_prices_market ON public.enam_market_prices(market_name);
CREATE INDEX IF NOT EXISTS idx_enam_prices_category ON public.enam_market_prices(category);
CREATE INDEX IF NOT EXISTS idx_enam_prices_modal ON public.enam_market_prices(modal_price DESC);
CREATE INDEX IF NOT EXISTS idx_enam_history_commodity_date ON public.enam_price_history(commodity, arrival_date_iso DESC);
CREATE INDEX IF NOT EXISTS idx_enam_history_state ON public.enam_price_history(state);

-- RLS Policies: Market price data is publicly readable; writes happen via backend service role
ALTER TABLE public.enam_market_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enam_price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enam_sync_metadata ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read enam_market_prices"
ON public.enam_market_prices FOR SELECT
TO authenticated, anon
USING (true);

CREATE POLICY "Public read enam_price_history"
ON public.enam_price_history FOR SELECT
TO authenticated, anon
USING (true);

CREATE POLICY "Public read enam_sync_metadata"
ON public.enam_sync_metadata FOR SELECT
TO authenticated, anon
USING (true);
