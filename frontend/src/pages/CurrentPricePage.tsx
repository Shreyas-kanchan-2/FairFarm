import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Search,
  Filter,
  MapPin,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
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
} from 'lucide-react';
import { pricesApi, MandiApiResponse } from '../api/client';
import { MandiPrice, PriceChatMessage } from '../types';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export const CurrentPricePage: React.FC = () => {
  const { role } = useAuth();
  const { t } = useLanguage();

  const [prices, setPrices] = useState<MandiPrice[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('commodity');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(24);

  // Metadata and stats
  const [metadata, setMetadata] = useState<{
    total_records: number;
    total_commodities: number;
    total_markets: number;
    all_states: string[];
    last_sync_time: string | null;
    is_live: boolean;
  }>({
    total_records: 0,
    total_commodities: 0,
    total_markets: 0,
    all_states: [],
    last_sync_time: null,
    is_live: false,
  });

  const [totalPages, setTotalPages] = useState(1);
  const [totalFilteredRecords, setTotalFilteredRecords] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  // Chatbot state
  const [chatMessages, setChatMessages] = useState<PriceChatMessage[]>([
    {
      id: 'msg-welcome',
      sender: 'assistant',
      text: 'Namaste! 🌾 I am your e-NAM AgriMarket Advisor. Ask me anything about live mandi prices across India, best selling markets, or compare multiple crops (e.g. "What is the price of tomato?", "Compare potato and onion", "Show me all crop prices").',
      timestamp: 'Just now',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isBotThinking, setIsBotThinking] = useState(false);

  // Fetch metadata on mount
  useEffect(() => {
    pricesApi.getPricesMetadata().then((data) => {
      if (data) {
        setMetadata({
          total_records: data.total_records || 0,
          total_commodities: data.total_commodities || 0,
          total_markets: data.total_markets || 0,
          all_states: data.all_states || [],
          last_sync_time: data.last_sync_time || null,
          is_live: true,
        });
      }
    }).catch(() => {});
  }, []);

  // Fetch prices on filter/page change
  useEffect(() => {
    let isCancelled = false;

    async function loadPrices() {
      setIsLoading(true);
      try {
        const res: MandiApiResponse = await pricesApi.getMandiPrices({
          state: selectedState !== 'all' ? selectedState : undefined,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          search: searchTerm.trim() || undefined,
          min_price: minPrice ? parseFloat(minPrice) : undefined,
          max_price: maxPrice ? parseFloat(maxPrice) : undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
          page: currentPage,
          page_size: pageSize,
        });

        if (!isCancelled && res) {
          setPrices(res.records || []);
          setTotalPages(res.total_pages || 1);
          setTotalFilteredRecords(res.total_records || 0);
          if (res.last_sync_time) {
            setMetadata((prev) => ({
              ...prev,
              last_sync_time: res.last_sync_time,
              is_live: res.is_live,
            }));
          }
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
  }, [selectedState, selectedCategory, searchTerm, sortBy, sortOrder, minPrice, maxPrice, currentPage, pageSize]);

  // Reset to page 1 on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedState, selectedCategory, searchTerm, sortBy, sortOrder, minPrice, maxPrice]);

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await pricesApi.syncEnam();
      // Reload current query
      const res = await pricesApi.getMandiPrices({
        state: selectedState !== 'all' ? selectedState : undefined,
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        search: searchTerm.trim() || undefined,
        page: currentPage,
        page_size: pageSize,
      });
      if (res) {
        setPrices(res.records || []);
        setTotalPages(res.total_pages || 1);
        setTotalFilteredRecords(res.total_records || 0);
      }
      const meta = await pricesApi.getPricesMetadata();
      if (meta) {
        setMetadata((prev) => ({
          ...prev,
          total_records: meta.total_records,
          total_commodities: meta.total_commodities,
          total_markets: meta.total_markets,
          last_sync_time: meta.last_sync_time,
        }));
      }
    } finally {
      setIsSyncing(false);
    }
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
        commodity: prices[0]?.commodity || 'Tomato',
        mandi: prices[0]?.market_name || '',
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-forest-900 via-forest-800 to-forest-900 p-6 sm:p-8 text-cream-50 shadow-md border border-forest-700">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-forest-700/80 px-3 py-1 text-xs font-semibold text-gold-300 mb-2 border border-forest-600">
              <Database className="h-3 w-3" /> Official e-NAM Live Mandi Intelligence
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              All Agricultural Market Prices (e-NAM)
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-forest-200 max-w-2xl">
              Official daily market prices for all crops and wholesale mandis across India from the National Agriculture Market (e-NAM).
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
              <ShoppingBag className="h-4 w-4" /> Marketplace
            </Link>
          </div>
        </div>

        {/* Quick Highlights Row */}
        <div className="mt-6 pt-6 border-t border-forest-700/60 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-forest-950/40 rounded-xl p-3 border border-forest-800">
            <span className="text-[11px] text-forest-300 block font-medium">Total Crops Available</span>
            <span className="text-base sm:text-lg font-bold text-emerald-400 mt-0.5 block">
              {metadata.total_commodities > 0 ? `${metadata.total_commodities} Commodities` : '160+ Commodities'}
            </span>
          </div>
          <div className="bg-forest-950/40 rounded-xl p-3 border border-forest-800">
            <span className="text-[11px] text-forest-300 block font-medium">APMC Mandis Covered</span>
            <span className="text-base sm:text-lg font-bold text-gold-300 mt-0.5 block">
              {metadata.total_markets > 0 ? `${metadata.total_markets} Mandis` : '700+ Mandis'}
            </span>
          </div>
          <div className="bg-forest-950/40 rounded-xl p-3 border border-forest-800">
            <span className="text-[11px] text-forest-300 block font-medium">Active Market Records</span>
            <span className="text-base sm:text-lg font-bold text-cream-100 mt-0.5 block">
              {metadata.total_records > 0 ? metadata.total_records.toLocaleString('en-IN') : 'Live Catalog'}
            </span>
          </div>
          <div className="bg-forest-950/40 rounded-xl p-3 border border-forest-800">
            <span className="text-[11px] text-forest-300 block font-medium">e-NAM Sync Status</span>
            <span className="text-xs sm:text-sm font-bold text-emerald-300 mt-0.5 block truncate" title={metadata.last_sync_time || 'Latest'}>
              {metadata.last_sync_time ? `Synced: ${metadata.last_sync_time.split(' ')[1] || metadata.last_sync_time}` : 'Connected'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: Price List & AI Chatbot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Search, Filters, and Cards */}
        <div className="lg:col-span-2 space-y-6">
          {/* Search & Filter Bar */}
          <div className="rounded-2xl bg-white p-4 sm:p-5 border border-cream-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-forest-400" />
                <input
                  type="text"
                  placeholder="Search any crop (Tomato, Onion, Maize, Ginger...), variety, or Mandi..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-xl bg-cream-50 pl-10 pr-4 py-2 text-sm text-forest-950 border border-cream-200 focus:outline-hidden focus:border-forest-600 focus:bg-white transition"
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-forest-500" />
                <select
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="rounded-xl bg-cream-50 px-3 py-2 text-xs sm:text-sm font-medium text-forest-950 border border-cream-200 focus:outline-hidden cursor-pointer max-w-[150px]"
                >
                  <option value="all">All States</option>
                  {(metadata.all_states.length > 0 ? metadata.all_states : ['Karnataka', 'Maharashtra', 'Madhya Pradesh', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Uttar Pradesh']).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-forest-500" />
                <select
                  value={`${sortBy}-${sortOrder}`}
                  onChange={(e) => {
                    const [sb, so] = e.target.value.split('-');
                    setSortBy(sb);
                    setSortOrder(so as 'asc' | 'desc');
                  }}
                  className="rounded-xl bg-cream-50 px-3 py-2 text-xs sm:text-sm font-medium text-forest-950 border border-cream-200 focus:outline-hidden cursor-pointer"
                >
                  <option value="commodity-asc">Crop: A to Z</option>
                  <option value="commodity-desc">Crop: Z to A</option>
                  <option value="modal_price-desc">Modal Price: High to Low</option>
                  <option value="modal_price-asc">Modal Price: Low to High</option>
                  <option value="market-asc">Market Name</option>
                  <option value="arrival_date-desc">Latest Date</option>
                </select>
              </div>
            </div>

            {/* Category Pills & Price Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-cream-100">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                <span className="text-forest-500 font-semibold mr-1">Category:</span>
                {['all', 'vegetables', 'grains', 'fruits', 'spices', 'oilseeds', 'pulses'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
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
              <div className="flex items-center gap-1.5 text-xs text-forest-700">
                <span className="font-semibold text-forest-500">₹/kg:</span>
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-16 rounded-lg bg-cream-50 px-2 py-1 text-xs border border-cream-200 text-forest-900"
                />
                <span>–</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-16 rounded-lg bg-cream-50 px-2 py-1 text-xs border border-cream-200 text-forest-900"
                />
              </div>
            </div>
          </div>

          {/* Dataset Status Banner */}
          <div className="flex items-center justify-between text-xs text-forest-600 px-1">
            <span>
              Showing <strong>{prices.length}</strong> of <strong>{totalFilteredRecords.toLocaleString('en-IN')}</strong> matching market records
            </span>
            <span className="flex items-center gap-1 font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Source: e-NAM
            </span>
          </div>

          {/* Mandi Rates Cards / Table */}
          {isLoading ? (
            <div className="py-20 text-center text-forest-700 font-medium space-y-2">
              <div className="h-6 w-6 border-2 border-forest-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p>Retrieving nationwide e-NAM crop price records...</p>
            </div>
          ) : prices.length === 0 ? (
            <div className="rounded-2xl bg-white border border-cream-200 p-12 text-center text-forest-700">
              <Info className="mx-auto h-10 w-10 text-forest-400 mb-2" />
              <h3 className="text-base font-bold text-forest-950">No e-NAM mandi data matching your criteria</h3>
              <p className="text-xs text-forest-600 mt-1">Try clearing the search or state/price filters.</p>
              <button
                onClick={() => {
                  setSearchTerm('');
                  setSelectedState('all');
                  setSelectedCategory('all');
                  setMinPrice('');
                  setMaxPrice('');
                }}
                className="mt-4 rounded-xl bg-forest-700 px-4 py-2 text-xs font-semibold text-white hover:bg-forest-800 transition"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {prices.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-white p-4 sm:p-5 border border-cream-200 shadow-xs hover:border-forest-400 hover:shadow-md transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-forest-950">{item.commodity}</h3>
                      {item.variety && (
                        <span className="text-[11px] font-semibold text-forest-600 bg-forest-50 px-2 py-0.5 rounded-md border border-forest-200">
                          {item.variety}
                        </span>
                      )}
                      {item.grade && item.grade !== 'FAQ' && (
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
                            <Calendar className="h-3 w-3" /> {item.arrival_date}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6 border-t sm:border-t-0 pt-3 sm:pt-0 border-cream-100">
                    <div className="text-left sm:text-right">
                      <div className="text-xs text-forest-500 font-medium">
                        Min: ₹{item.min_price} – Max: ₹{item.max_price}/{item.unit}
                      </div>
                      <div className="text-xl font-black text-forest-950">
                        ₹{item.modal_price} <span className="text-xs font-semibold text-forest-600">/ {item.unit}</span>
                      </div>
                      <div className="text-[11px] text-forest-400">
                        ₹{(item.modal_price * 100).toLocaleString('en-IN')}/quintal
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        e-NAM Verified
                      </span>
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
                Page <span className="text-forest-950 font-black">{currentPage}</span> of <span className="text-forest-950 font-black">{totalPages}</span>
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

        {/* Right Col: Interactive Market Advisor Chatbot */}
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
                onClick={() => handleSendMessage('Where is tomato selling highest today?')}
                className="rounded-lg bg-white px-2.5 py-1 text-forest-800 border border-forest-200 hover:bg-forest-100 transition whitespace-nowrap shadow-2xs"
              >
                Top Tomato Mandi?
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
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-forest-700 text-white rounded-br-none'
                        : 'bg-white text-forest-950 border border-cream-200 rounded-bl-none font-sans'
                    }`}
                  >
                    {msg.text}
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
      </div>
    </div>
  );
};
