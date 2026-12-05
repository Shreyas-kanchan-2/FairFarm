import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Filter,
  MapPin,
  Sparkles,
  Bot,
  Send,
  Building2,
  Calendar,
  ShoppingBag,
  Info,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  Database,
  AlertTriangle,
  LayoutGrid,
  Table2,
} from 'lucide-react';
import { pricesApi, MandiApiResponse, MandiMetadataResponse } from '../api/client';
import { MandiPrice, PriceChatMessage } from '../types';
import { useAuth } from '../context/AuthContext';
import { ChatFormattedMessage } from '../components/ChatFormattedMessage';
import { useLanguage } from '../context/LanguageContext';

export const CurrentPricePage: React.FC = () => {
  const { t } = useLanguage();
  const { role, token } = useAuth();
  const isFarmer = role === 'farmer';

  const [prices, setPrices] = useState<MandiPrice[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedDistrict, setSelectedDistrict] = useState('all');
  const [selectedMarket, setSelectedMarket] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('commodity');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [debouncedMinPrice, setDebouncedMinPrice] = useState<string>('');
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Metadata and stats
  const [metadata, setMetadata] = useState<MandiMetadataResponse>({
    total_records: 0,
    total_commodities: 0,
    total_markets: 0,
    all_commodities: [],
    all_states: [],
    all_districts: [],
    all_markets: [],
    all_categories: [],
    last_sync_time: null,
    source_updated_date: null,
    source: 'eNAM',
    is_live: false,
    is_stale: false,
    sync_error: null,
  });

  const [totalPages, setTotalPages] = useState(1);
  const [totalFilteredRecords, setTotalFilteredRecords] = useState(0);
  const [filteredMarketsCount, setFilteredMarketsCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const lastSuccessfulPricesRef = useRef<MandiPrice[]>([]);

  // Chatbot state
  const [chatMessages, setChatMessages] = useState<PriceChatMessage[]>([
    {
      id: 'msg-welcome',
      sender: 'assistant',
      text: 'Namaste! 🌾 I am your e-NAM AgriMarket Advisor. Ask me about current mandi prices for any crop, filter by state or market, or compare multiple crops (e.g. *"What is the current price of tomato?"*, *"Tell me the current prices of tomato, onion and potato"*, *"Show me all available crop prices"*).',
      timestamp: 'Just now',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isBotThinking, setIsBotThinking] = useState(false);

  // Fetch cascading metadata whenever state or district changes
  useEffect(() => {
    let cancelled = false;
    pricesApi
      .getPricesMetadata({
        state: selectedState !== 'all' ? selectedState : undefined,
        district: selectedDistrict !== 'all' ? selectedDistrict : undefined,
      })
      .then((data) => {
        if (!cancelled && data) {
          setMetadata(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedState, selectedDistrict]);

  // Reset child location dropdowns when parent changes
  const handleStateChange = (newState: string) => {
    setSelectedState(newState);
    setSelectedDistrict('all');
    setSelectedMarket('all');
    setCurrentPage(1);
  };

  const handleDistrictChange = (newDistrict: string) => {
    setSelectedDistrict(newDistrict);
    setSelectedMarket('all');
    setCurrentPage(1);
  };

  // Debounce text & price range inputs and reset page cleanly without double-fetching
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setDebouncedMinPrice(minPrice);
      setDebouncedMaxPrice(maxPrice);
      setCurrentPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, minPrice, maxPrice]);

  // Fetch prices on filter/page change
  useEffect(() => {
    let isCancelled = false;

    async function loadPrices() {
      setIsLoading(true);
      try {
        const res: MandiApiResponse = await pricesApi.getMandiPrices({
          state: selectedState !== 'all' ? selectedState : undefined,
          district: selectedDistrict !== 'all' ? selectedDistrict : undefined,
          market: selectedMarket !== 'all' ? selectedMarket : undefined,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          search: debouncedSearch.trim() || undefined,
          min_price: debouncedMinPrice ? parseFloat(debouncedMinPrice) : undefined,
          max_price: debouncedMaxPrice ? parseFloat(debouncedMaxPrice) : undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
          page: currentPage,
          page_size: pageSize,
        });

        if (isCancelled || !res) return;

        if (res.sync_error && (!res.records || res.records.length === 0)) {
          setApiError(res.sync_error);
          if (lastSuccessfulPricesRef.current.length > 0) {
            setPrices(lastSuccessfulPricesRef.current);
          } else {
            setPrices([]);
            setTotalPages(1);
            setTotalFilteredRecords(0);
          }
        } else {
          setApiError(res.sync_error || null);
          const recs = res.records || [];
          setPrices(recs);
          if (recs.length > 0) {
            lastSuccessfulPricesRef.current = recs;
          }
          setTotalPages(res.total_pages || 1);
          setTotalFilteredRecords(res.total_records || 0);
          setFilteredMarketsCount(res.markets_covered || 0);
          setMetadata((prev) => ({
            ...prev,
            last_sync_time: res.last_sync_time ?? prev.last_sync_time,
            source_updated_date: res.source_updated_date ?? prev.source_updated_date,
            is_live: res.is_live,
            is_stale: res.is_stale,
            sync_error: res.sync_error,
          }));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadPrices();
    return () => {
      isCancelled = true;
    };
  }, [
    selectedState,
    selectedDistrict,
    selectedMarket,
    selectedCategory,
    debouncedSearch,
    sortBy,
    sortOrder,
    debouncedMinPrice,
    debouncedMaxPrice,
    currentPage,
    pageSize,
  ]);

  const handleManualSync = async () => {
    if (!token) {
      setSyncNotice('Please sign in to trigger a manual e-NAM synchronization.');
      return;
    }
    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const syncRes = await pricesApi.syncEnam();
      if (syncRes?.message) {
        setSyncNotice(syncRes.message);
      } else if (syncRes?.status === 'success') {
        setSyncNotice(`Synced ${syncRes.total_records?.toLocaleString('en-IN') || ''} e-NAM records successfully.`);
      }

      const [res, meta] = await Promise.all([
        pricesApi.getMandiPrices({
          state: selectedState !== 'all' ? selectedState : undefined,
          district: selectedDistrict !== 'all' ? selectedDistrict : undefined,
          market: selectedMarket !== 'all' ? selectedMarket : undefined,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          search: debouncedSearch.trim() || undefined,
          min_price: debouncedMinPrice ? parseFloat(debouncedMinPrice) : undefined,
          max_price: debouncedMaxPrice ? parseFloat(debouncedMaxPrice) : undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
          page: currentPage,
          page_size: pageSize,
        }),
        pricesApi.getPricesMetadata({
          state: selectedState !== 'all' ? selectedState : undefined,
          district: selectedDistrict !== 'all' ? selectedDistrict : undefined,
        }),
      ]);

      if (res && res.records) {
        setPrices(res.records);
        if (res.records.length > 0) {
          lastSuccessfulPricesRef.current = res.records;
        }
        setTotalPages(res.total_pages || 1);
        setTotalFilteredRecords(res.total_records || 0);
        setFilteredMarketsCount(res.markets_covered || 0);
        setApiError(res.sync_error || null);
      }
      if (meta) {
        setMetadata(meta);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setSelectedState('all');
    setSelectedDistrict('all');
    setSelectedMarket('all');
    setSelectedCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('commodity');
    setSortOrder('asc');
    setCurrentPage(1);
  };

  const handleSendMessage = async (queryText?: string) => {
    const textToSend = queryText || chatInput;
    if (!textToSend.trim() || isBotThinking) return;

    const userMsg: PriceChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    if (!queryText) setChatInput('');
    setIsBotThinking(true);

    try {
      const botReply = await pricesApi.askChatbot(textToSend, {
        role: role || 'farmer',
        mode: 'current',
      });

      const assistantMsg: PriceChatMessage = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: botReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          sender: 'assistant',
          text: 'Temporary connection delay with e-NAM services. Please try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsBotThinking(false);
    }
  };

  const formatPriceCell = (val: number) => (val > 0 ? `₹${val}` : 'N/A');
  const formatQuintalCell = (val?: number, perKg?: number) => {
    const q = val && val > 0 ? val : perKg && perKg > 0 ? perKg * 100 : 0;
    return q > 0 ? `₹${Math.round(q).toLocaleString('en-IN')}/q` : 'N/A';
  };

  const isStaleBannerVisible = Boolean(metadata.is_stale || !metadata.is_live || apiError);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-forest-900 via-forest-800 to-forest-900 p-6 sm:p-8 text-cream-50 shadow-md border border-forest-700">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-forest-700/80 px-3 py-1 text-xs font-semibold text-gold-300 mb-2 border border-forest-600">
              <Database className="h-3 w-3" /> Official e-NAM National Market Price Directory
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">{t('currentPricesHeading')}</h1>
            <p className="mt-1 text-xs sm:text-sm text-forest-200 max-w-2xl">
              Complete daily commodity rates across Indian wholesale APMC mandis powered by the National Agriculture Market (e-NAM).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <button
              onClick={handleManualSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest-700/90 hover:bg-forest-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-cream-100 transition border border-forest-600 disabled:opacity-50"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing e-NAM...' : 'Refresh e-NAM'}
            </button>
            <Link
              to="/prices/future"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gold-500 px-4 py-2 text-xs sm:text-sm font-bold text-forest-950 hover:bg-gold-400 transition shadow-xs"
            >
              <Sparkles className="h-4 w-4" /> Future Price Predictions
            </Link>
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2 text-xs sm:text-sm font-semibold text-cream-100 hover:bg-forest-700 transition border border-forest-700"
            >
              <ShoppingBag className="h-4 w-4" /> {t('navMarketplace')}
            </Link>
          </div>
        </div>

        {/* Quick Highlights Row */}
        <div className="mt-6 pt-6 border-t border-forest-700/60 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-forest-950/40 rounded-xl p-3 border border-forest-800">
            <span className="text-[11px] text-forest-300 block font-medium">Total Crops Supported</span>
            <span className="text-base sm:text-lg font-bold text-emerald-400 mt-0.5 block">
              {metadata.total_commodities > 0 ? `${metadata.total_commodities} Commodities` : 'Unavailable'}
            </span>
          </div>
          <div className="bg-forest-950/40 rounded-xl p-3 border border-forest-800">
            <span className="text-[11px] text-forest-300 block font-medium">Total Markets Covered</span>
            <span className="text-base sm:text-lg font-bold text-gold-300 mt-0.5 block">
              {metadata.total_markets > 0 ? `${metadata.total_markets.toLocaleString('en-IN')} Mandis` : 'Unavailable'}
            </span>
          </div>
          <div className="bg-forest-950/40 rounded-xl p-3 border border-forest-800">
            <span className="text-[11px] text-forest-300 block font-medium">Total e-NAM Records</span>
            <span className="text-base sm:text-lg font-bold text-cream-100 mt-0.5 block">
              {metadata.total_records > 0 ? metadata.total_records.toLocaleString('en-IN') : '0'}
            </span>
          </div>
          <div className="bg-forest-950/40 rounded-xl p-3 border border-forest-800">
            <span className="text-[11px] text-forest-300 block font-medium">Last Successful Sync</span>
            <span
              className={`text-xs sm:text-sm font-bold mt-0.5 block truncate ${
                metadata.is_live ? 'text-emerald-300' : 'text-amber-300'
              }`}
              title={metadata.last_sync_time || 'Not synced yet'}
            >
              {metadata.last_sync_time || 'Pending sync'}
            </span>
          </div>
        </div>
      </div>

      {/* Stale Data / API Error / Sync Feedback Banner */}
      {isStaleBannerVisible && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold">
              {prices.length > 0
                ? 'Showing last successfully fetched e-NAM data (cached/stale)'
                : 'e-NAM price service temporarily unavailable'}
            </p>
            <p className="text-amber-800">
              {apiError || metadata.sync_error || 'Live synchronization is pending or could not reach the upstream gateway.'}
              {metadata.last_sync_time ? ` Last successful sync: ${metadata.last_sync_time}.` : ''}
            </p>
          </div>
        </div>
      )}

      {syncNotice && (
        <div className="rounded-xl border border-forest-200 bg-forest-50 px-4 py-2.5 text-xs text-forest-900 flex items-center justify-between">
          <span>{syncNotice}</span>
          <button onClick={() => setSyncNotice(null)} className="text-forest-500 hover:text-forest-800 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid: Price List & Farmer-Only SVS AI Chatbot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Cols: Search, Filters, and Cards/Table */}
        <div className={`${isFarmer ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-5`}>
          {/* Search & Multi-Faceted Filter Bar */}
          <div className="rounded-2xl bg-white p-4 sm:p-5 border border-cream-200 shadow-xs space-y-4">
            {/* Search & Sort Row */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-forest-400" />
                <input
                  type="text"
                  placeholder="Search any crop (Tomato, Maize, Ginger, Areca...), variety, or Mandi..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-xl bg-cream-50 pl-10 pr-4 py-2 text-sm text-forest-950 border border-cream-200 focus:outline-hidden focus:border-forest-600 focus:bg-white transition"
                />
              </div>

              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-forest-500 flex-shrink-0" />
                <select
                  aria-label="Sort prices"
                  value={`${sortBy}-${sortOrder}`}
                  onChange={(e) => {
                    const [sb, so] = e.target.value.split('-');
                    setSortBy(sb);
                    setSortOrder(so as 'asc' | 'desc');
                    setCurrentPage(1);
                  }}
                  className="rounded-xl bg-cream-50 px-3 py-2 text-xs sm:text-sm font-medium text-forest-950 border border-cream-200 focus:outline-hidden cursor-pointer"
                >
                  <option value="commodity-asc">Crop: A to Z</option>
                  <option value="commodity-desc">Crop: Z to A</option>
                  <option value="modal_price-desc">Modal Price: High to Low</option>
                  <option value="modal_price-asc">Modal Price: Low to High</option>
                  <option value="min_price-desc">Min Price: High to Low</option>
                  <option value="min_price-asc">Min Price: Low to High</option>
                  <option value="max_price-desc">Max Price: High to Low</option>
                  <option value="max_price-asc">Max Price: Low to High</option>
                  <option value="market-asc">Market Name (A–Z)</option>
                  <option value="arrival_date-desc">Latest Market Update</option>
                </select>
              </div>
            </div>

            {/* Cascading Location Filters: State -> District -> Mandi/Market */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-forest-500 flex-shrink-0" />
                <select
                  aria-label="Filter by state"
                  value={selectedState}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full rounded-xl bg-cream-50 px-3 py-2 text-xs font-medium text-forest-950 border border-cream-200 focus:outline-hidden cursor-pointer"
                >
                  <option value="all">All States ({metadata.all_states.length})</option>
                  {metadata.all_states.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <select
                aria-label="Filter by district"
                value={selectedDistrict}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full rounded-xl bg-cream-50 px-3 py-2 text-xs font-medium text-forest-950 border border-cream-200 focus:outline-hidden cursor-pointer"
              >
                <option value="all">All Districts ({metadata.all_districts.length})</option>
                {metadata.all_districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                aria-label="Filter by mandi or market"
                value={selectedMarket}
                onChange={(e) => {
                  setSelectedMarket(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-xl bg-cream-50 px-3 py-2 text-xs font-medium text-forest-950 border border-cream-200 focus:outline-hidden cursor-pointer"
              >
                <option value="all">All Mandis ({metadata.all_markets.length})</option>
                {metadata.all_markets.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            {/* Category Pills & Price Range Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-cream-100">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                <span className="text-forest-500 font-semibold mr-1">Category:</span>
                {['all', 'vegetables', 'fruits', 'grains', 'spices', 'oilseeds', 'pulses', 'other'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setSelectedCategory(cat);
                      setCurrentPage(1);
                    }}
                    className={`rounded-lg px-2.5 py-1 font-medium capitalize transition whitespace-nowrap ${
                      selectedCategory === cat
                        ? 'bg-forest-700 text-white font-semibold shadow-xs'
                        : 'bg-cream-100 text-forest-800 hover:bg-cream-200'
                    }`}
                  >
                    {cat === 'all' ? 'All Produce' : cat}
                  </button>
                ))}
              </div>

              {/* Price range inputs */}
              <div className="flex items-center gap-1.5 text-xs text-forest-700 flex-shrink-0">
                <span className="font-semibold text-forest-500">Modal ₹/kg:</span>
                <input
                  type="number"
                  min={0}
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-16 rounded-lg bg-cream-50 px-2 py-1 text-xs border border-cream-200 text-forest-900"
                />
                <span>–</span>
                <input
                  type="number"
                  min={0}
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-16 rounded-lg bg-cream-50 px-2 py-1 text-xs border border-cream-200 text-forest-900"
                />
              </div>
            </div>
          </div>

          {/* Dataset Status Bar + View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-forest-600 px-1">
            <span>
              Showing <strong>{prices.length}</strong> of <strong>{totalFilteredRecords.toLocaleString('en-IN')}</strong> matching records
              {filteredMarketsCount > 0 ? ` across ${filteredMarketsCount.toLocaleString('en-IN')} markets` : ''}
            </span>

            <div className="flex items-center gap-2">
              <select
                aria-label="Records per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg bg-white border border-cream-200 px-2 py-1 text-xs text-forest-800"
              >
                <option value={24}>24 / page</option>
                <option value={50}>50 / page</option>
                <option value={100}>100 / page</option>
              </select>

              <div className="inline-flex rounded-lg border border-cream-200 bg-white p-0.5">
                <button
                  onClick={() => setViewMode('cards')}
                  aria-label="Cards view"
                  className={`p-1 rounded ${viewMode === 'cards' ? 'bg-forest-700 text-white' : 'text-forest-600 hover:bg-cream-100'}`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  aria-label="Table view"
                  className={`p-1 rounded ${viewMode === 'table' ? 'bg-forest-700 text-white' : 'text-forest-600 hover:bg-cream-100'}`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <span
                className={`flex items-center gap-1 font-medium px-2 py-0.5 rounded-md border ${
                  metadata.is_live && !metadata.is_stale
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : 'text-amber-700 bg-amber-50 border-amber-200'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    metadata.is_live && !metadata.is_stale ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                Source: eNAM {metadata.is_live && !metadata.is_stale ? '(Live)' : '(Cached)'}
              </span>
            </div>
          </div>

          {/* Mandi Rates Cards or Table */}
          {isLoading ? (
            <div className="py-20 text-center text-forest-700 font-medium space-y-2">
              <div className="h-6 w-6 border-2 border-forest-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p>Retrieving nationwide e-NAM crop price records...</p>
            </div>
          ) : prices.length === 0 ? (
            <div className="rounded-2xl bg-white border border-cream-200 p-12 text-center text-forest-700">
              <Info className="mx-auto h-10 w-10 text-forest-400 mb-2" />
              <h3 className="text-base font-bold text-forest-950">
                {apiError ? 'e-NAM crop price data is currently unavailable' : 'No e-NAM mandi records match your filters'}
              </h3>
              <p className="text-xs text-forest-600 mt-1">
                {apiError
                  ? apiError
                  : 'Try resetting your search, state, district, market, or price filters.'}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  onClick={resetAllFilters}
                  className="rounded-xl bg-forest-700 px-4 py-2 text-xs font-semibold text-white hover:bg-forest-800 transition"
                >
                  Reset All Filters
                </button>
                {apiError && (
                  <button
                    onClick={handleManualSync}
                    className="rounded-xl bg-cream-100 px-4 py-2 text-xs font-semibold text-forest-800 hover:bg-cream-200 transition"
                  >
                    Retry e-NAM Sync
                  </button>
                )}
              </div>
            </div>
          ) : viewMode === 'table' ? (
            <div className="rounded-2xl bg-white border border-cream-200 shadow-xs overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-forest-900/5 border-b border-cream-200 text-forest-900 font-bold">
                    <th className="px-3.5 py-3">Crop</th>
                    <th className="px-3.5 py-3">Market</th>
                    <th className="px-3.5 py-3">Location</th>
                    <th className="px-3.5 py-3 text-right">Min Price</th>
                    <th className="px-3.5 py-3 text-right">Max Price</th>
                    <th className="px-3.5 py-3 text-right">Modal Price</th>
                    <th className="px-3.5 py-3">Arrival Date</th>
                    <th className="px-3.5 py-3">Unit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-100">
                  {prices.map((item) => (
                    <tr key={item.id} className="hover:bg-cream-50/80 transition">
                      <td className="px-3.5 py-3">
                        <div className="font-bold text-forest-950">{item.commodity}</div>
                        <div className="text-[11px] text-forest-500">
                          {item.variety}{item.grade ? ` · ${item.grade}` : ''}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 font-medium text-forest-900">{item.market_name}</td>
                      <td className="px-3.5 py-3 text-forest-700">
                        {item.district ? `${item.district}, ` : ''}{item.state}
                      </td>
                      <td className="px-3.5 py-3 text-right text-forest-700">{formatPriceCell(item.min_price)}</td>
                      <td className="px-3.5 py-3 text-right text-forest-700">{formatPriceCell(item.max_price)}</td>
                      <td className="px-3.5 py-3 text-right">
                        <div className="font-black text-forest-950">{formatPriceCell(item.modal_price)}</div>
                        <div className="text-[10px] text-forest-400">
                          {formatQuintalCell(item.modal_price_quintal, item.modal_price)}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-forest-600 whitespace-nowrap">{item.arrival_date}</td>
                      <td className="px-3.5 py-3 text-forest-600">
                        <div>₹/{item.unit}</div>
                        <div className="text-[10px] text-forest-400">
                          {item.price_unit || 'Rs./Quintal'}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-3">
              {prices.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-white p-4 sm:p-5 border border-cream-200 shadow-xs hover:border-forest-400 hover:shadow-md transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-forest-950">{item.commodity}</h3>
                      {item.variety && (
                        <span className="text-[11px] font-semibold text-forest-600 bg-forest-50 px-2 py-0.5 rounded-md border border-forest-200">
                          {item.variety}
                        </span>
                      )}
                      {item.grade && (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          Grade: {item.grade}
                        </span>
                      )}
                      <span className="text-[10px] uppercase font-bold text-forest-500 bg-cream-100 px-1.5 py-0.5 rounded">
                        {item.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-forest-700 flex-wrap">
                      <span className="flex items-center gap-1 font-medium">
                        <Building2 className="h-3.5 w-3.5 text-forest-500" /> {item.market_name}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-forest-500" /> {item.district ? `${item.district}, ` : ''}{item.state}
                      </span>
                      {item.arrival_date && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-forest-500">
                            <Calendar className="h-3 w-3" /> Arrival: {item.arrival_date}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6 border-t sm:border-t-0 pt-3 sm:pt-0 border-cream-100">
                    <div className="text-left sm:text-right">
                      <div className="text-xs text-forest-500 font-medium">
                        Min: {formatPriceCell(item.min_price)} – Max: {formatPriceCell(item.max_price)} / {item.unit}
                      </div>
                      <div className="text-xl font-black text-forest-950">
                        {formatPriceCell(item.modal_price)}{' '}
                        {item.modal_price > 0 && (
                          <span className="text-xs font-semibold text-forest-600">/ {item.unit}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-forest-400">
                        {formatQuintalCell(item.modal_price_quintal, item.modal_price)} · {item.price_unit || 'Rs./Quintal'}
                      </div>
                    </div>

                    <div className="text-right space-y-1">
                      <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {item.source || 'e-NAM'}
                      </span>
                      {metadata.last_sync_time && (
                        <div className="text-[10px] text-forest-400 whitespace-nowrap">
                          Sync: {metadata.last_sync_time}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="rounded-2xl bg-white border border-cream-200 p-4 flex items-center justify-between shadow-xs">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="inline-flex items-center gap-1 rounded-xl bg-cream-100 px-3 py-1.5 text-xs font-bold text-forest-800 hover:bg-cream-200 disabled:opacity-40 transition"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>

              <div className="text-xs font-semibold text-forest-800">
                Page <span className="text-forest-950 font-black">{currentPage}</span> of{' '}
                <span className="text-forest-950 font-black">{totalPages}</span>
              </div>

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="inline-flex items-center gap-1 rounded-xl bg-cream-100 px-3 py-1.5 text-xs font-bold text-forest-800 hover:bg-cream-200 disabled:opacity-40 transition"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Mandi vs FairFarm Direct NetProfit Callout */}
          <div className="rounded-2xl bg-forest-50 border border-forest-200 p-5 space-y-2">
            <h4 className="text-sm font-black text-forest-900 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-gold-600" />
              Why FairFarm Direct Prices Beat Nominal Mandi Rates
            </h4>
            <p className="text-xs text-forest-800 leading-relaxed">
              When selling through traditional APMC mandis, nominal price quotes hide heavy middleman deductions: commission agents take 6–8%, unloading charges deduct 2%, and transit delays cause produce spoilage. FairFarm connects you directly to verified buyers with automated NetProfit ranking and pooled shared transport!
            </p>
          </div>
        </div>

        {/* Right Col: Interactive Market Advisor Chatbot (Farmer-only SVS) */}
        {isFarmer && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-cream-200 shadow-xs overflow-hidden flex flex-col h-[650px] sticky top-6">
            {/* Chatbot Header */}
            <div className="bg-forest-900 p-4 text-cream-50 flex items-center gap-2.5 border-b border-forest-800">
              <div className="h-9 w-9 rounded-xl bg-forest-700 flex items-center justify-center text-gold-300">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  e-NAM SVS Advisor
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                </h3>
                <p className="text-[11px] text-forest-200">All India crop mandi rates intelligence</p>
              </div>
            </div>

            {/* Quick Suggestion Pills */}
            <div className="bg-forest-50 p-2.5 border-b border-forest-100 flex gap-1.5 overflow-x-auto text-[11px]">
              <button
                onClick={() => handleSendMessage('What is the current price of tomato in Karnataka?')}
                className="rounded-lg bg-white px-2.5 py-1 text-forest-800 border border-forest-200 hover:bg-forest-100 transition whitespace-nowrap shadow-2xs"
              >
                Tomato in Karnataka
              </button>
              <button
                onClick={() => handleSendMessage('Tell me the current prices of tomato, onion and potato')}
                className="rounded-lg bg-white px-2.5 py-1 text-forest-800 border border-forest-200 hover:bg-forest-100 transition whitespace-nowrap shadow-2xs"
              >
                Multi-Crop Compare
              </button>
              <button
                onClick={() => handleSendMessage('Show me all available crop prices')}
                className="rounded-lg bg-white px-2.5 py-1 text-forest-800 border border-forest-200 hover:bg-forest-100 transition whitespace-nowrap shadow-2xs"
              >
                All Crop Prices
              </button>
            </div>

            {/* Messages Container */}
            <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-cream-50/50">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                      msg.sender === 'user'
                        ? 'bg-forest-700 text-white rounded-br-none'
                        : 'bg-white text-forest-950 border border-cream-200 rounded-bl-none font-sans'
                    }`}
                  >
                    <ChatFormattedMessage text={msg.text} />
                  </div>
                  <span className="text-[10px] text-forest-400 mt-1 px-1">{msg.timestamp}</span>
                </div>
              ))}
              {isBotThinking && (
                <div className="flex items-center gap-1.5 text-xs text-forest-600 bg-white rounded-xl p-2.5 border border-cream-200 self-start animate-pulse">
                  <Bot className="h-3.5 w-3.5 text-forest-600" />
                  Querying e-NAM nationwide market arrivals...
                </div>
              )}
            </div>

            {/* Chat Input */}
            <div className="p-3 bg-white border-t border-cream-200 flex items-center gap-2">
              <input
                type="text"
                placeholder="Ask about any crop price, market, or compare..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                className="flex-1 rounded-xl bg-cream-50 px-3.5 py-2 text-xs text-forest-950 border border-cream-200 focus:outline-hidden focus:border-forest-600 focus:bg-white transition"
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={!chatInput.trim() || isBotThinking}
                className="h-8 w-8 rounded-xl bg-forest-700 text-cream-50 flex items-center justify-center hover:bg-forest-800 disabled:opacity-40 transition shadow-xs"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
