import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  History,
  ArrowRight,
  Send,
  Compass,
  CheckCircle2,
  DollarSign,
  ShoppingBag,
  Radio,
  MapPin,
  Filter,
  Search,
} from 'lucide-react';
import { pricesApi } from '../api/client';
import { MANDI_PRICES_DATA, ALL_CROP_CATALOG } from '../api/priceData';
import { PriceForecast, PriceChatMessage, CropForecastSummary } from '../types';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export const FuturePricePage: React.FC = () => {
  const { t } = useLanguage();
  const { role } = useAuth();

  const [selectedCommodity, setSelectedCommodity] = useState('Tomato');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState<string | undefined>(undefined);
  const [cropCategory, setCropCategory] = useState<string>('all');
  const [cropSearch, setCropSearch] = useState('');
  const [forecast, setForecast] = useState<PriceForecast | null>(null);
  const [allForecasts, setAllForecasts] = useState<CropForecastSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const cropMandis = MANDI_PRICES_DATA.filter(
    (m) => m.commodity.toLowerCase() === selectedCommodity.toLowerCase()
  );
  const allKnownStates = Array.from(
    new Set([
      ...MANDI_PRICES_DATA.map((m) => m.state),
      ...ALL_CROP_CATALOG.map((c) => c.state),
    ])
  ).sort();
  const availableStates =
    cropMandis.length > 0
      ? Array.from(new Set(cropMandis.map((m) => m.state))).sort()
      : allKnownStates;
  const availablePlaces =
    selectedState === 'all'
      ? cropMandis
      : cropMandis.filter((m) => m.state.toLowerCase() === selectedState.toLowerCase());

  const filteredCatalogCrops = ALL_CROP_CATALOG.filter((c) => {
    if (cropCategory !== 'all' && c.category !== cropCategory) return false;
    if (cropSearch.trim() && !c.commodity.toLowerCase().includes(cropSearch.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  // Forecast Chatbot state
  const [chatMessages, setChatMessages] = useState<PriceChatMessage[]>([
    {
      id: 'msg-fore-welcome',
      sender: 'assistant',
      text: 'Namaste! I am the FairFarm AgriForecast AI Engine. Ask me about previous crop rates, whether prices will increase or decrease, or the optimal week to harvest and sell.',
      timestamp: 'Just now',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isBotThinking, setIsBotThinking] = useState(false);

  const loadForecast = useCallback(
    async (commodity: string, location?: string, state?: string, background = false) => {
      if (background) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      try {
        const [data, allData] = await Promise.all([
          pricesApi.getForecast(commodity, location, state),
          pricesApi.getAllForecasts(state),
        ]);
        setForecast(data);
        setAllForecasts(allData);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    loadForecast(selectedCommodity, selectedLocation, selectedState, false);
    const interval = setInterval(() => {
      loadForecast(selectedCommodity, selectedLocation, selectedState, true);
    }, 60000);
    return () => clearInterval(interval);
  }, [selectedCommodity, selectedLocation, selectedState, loadForecast]);

  const handleSendMessage = async (queryText?: string) => {
    const textToSend = queryText || chatInput;
    if (!textToSend.trim()) return;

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
        commodity: selectedCommodity,
        role: role || 'farmer',
      });

      const assistantMsg: PriceChatMessage = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: botReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setIsBotThinking(false);
    }
  };

  // Helper for SVG Chart calculation
  const points = forecast?.trend_points || [];
  const allVals = points.flatMap((p) => [
    p.predicted_price,
    p.confidence_low ?? p.predicted_price,
    p.confidence_high ?? p.predicted_price,
  ]);
  const minVal = allVals.length > 0 ? Math.min(...allVals) * 0.92 : 20;
  const maxVal = allVals.length > 0 ? Math.max(...allVals) * 1.08 : 50;
  const chartHeight = 200;
  const chartWidth = 600;

  const getX = (idx: number) =>
    points.length > 1 ? 45 + (idx / (points.length - 1)) * (chartWidth - 90) : chartWidth / 2;
  const getY = (val: number) =>
    chartHeight - 28 - ((val - minVal) / Math.max(maxVal - minVal, 1)) * (chartHeight - 52);

  const todayIdx = points.findIndex((p) => p.day_offset === 0);
  const splitIdx = todayIdx >= 0 ? todayIdx : Math.floor(points.length / 2);

  const historicalCoords = points
    .slice(0, splitIdx + 1)
    .map((p, idx) => `${getX(idx)},${getY(p.predicted_price)}`)
    .join(' ');

  const futurePoints = points.slice(splitIdx);
  const futureCoords = futurePoints
    .map((p, i) => `${getX(splitIdx + i)},${getY(p.predicted_price)}`)
    .join(' ');

  const confidencePolygon =
    futurePoints.length > 1
      ? [
          ...futurePoints.map((p, i) => `${getX(splitIdx + i)},${getY(p.confidence_high)}`),
          ...futurePoints
            .slice()
            .reverse()
            .map((p, i) => `${getX(splitIdx + futurePoints.length - 1 - i)},${getY(p.confidence_low)}`),
        ].join(' ')
      : '';

  const direction =
    forecast?.direction ||
    (forecast && forecast.forecast_15d >= forecast.current_price ? 'increase' : 'decrease');

  const diff15 = forecast ? Math.round((forecast.forecast_15d - forecast.current_price) * 10) / 10 : 0;
  const pct15 =
    forecast?.change_percent_15d ??
    (forecast && forecast.current_price > 0
      ? Math.round(((forecast.forecast_15d - forecast.current_price) / forecast.current_price) * 1000) / 10
      : 0);

  const renderDeltaBadge = (targetPrice: number, basePrice: number, explicitPct?: number) => {
    const diff = Math.round((targetPrice - basePrice) * 10) / 10;
    const pct =
      explicitPct ??
      (basePrice > 0 ? Math.round(((targetPrice - basePrice) / basePrice) * 1000) / 10 : 0);
    const isUp = diff > 0.2;
    const isDown = diff < -0.2;

    if (isUp) {
      return (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 mt-1">
          <TrendingUp className="h-3 w-3" /> +₹{diff.toFixed(1)} (+{Math.abs(pct)}%) Increase
        </span>
      );
    }
    if (isDown) {
      return (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-rose-700 mt-1">
          <TrendingDown className="h-3 w-3" /> -₹{Math.abs(diff).toFixed(1)} (-{Math.abs(pct)}%) Decrease
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-700 mt-1">
        <Minus className="h-3 w-3" /> Stable ({pct >= 0 ? `+${pct}%` : `${pct}%`})
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-forest-900 via-forest-800 to-forest-900 p-6 sm:p-8 text-cream-50 shadow-md border border-forest-700">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-forest-700/80 px-3 py-1 text-xs font-semibold text-gold-300 mb-2 border border-forest-600">
              <Radio className="h-3 w-3 text-emerald-400 animate-pulse" />
              Real-Time Market Intelligence & Price Forecast
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              {t('navEstimatedFuturePrice')}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-forest-200 max-w-2xl">
              Live crop rates, previous price history, and 7 to 60-day increase/decrease projections powered by real-time mandi arrivals and regional weather signals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <button
              onClick={() => loadForecast(selectedCommodity, selectedLocation, selectedState, true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest-800 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-cream-100 hover:bg-forest-700 transition border border-forest-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 text-emerald-400 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Syncing...' : 'Refresh Live'}
            </button>
            <Link
              to="/prices/current"
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-cream-100 hover:bg-forest-700 transition border border-forest-700"
            >
              <TrendingUp className="h-4 w-4 text-gold-400" /> Current Mandi Rates
            </Link>
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gold-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-forest-950 hover:bg-gold-400 transition shadow-xs"
            >
              <ShoppingBag className="h-4 w-4" /> Marketplace
            </Link>
          </div>
        </div>

        {/* Commodity Category, Search & All Available Crops */}
        <div className="mt-6 pt-5 border-t border-forest-700/60 space-y-3 text-xs sm:text-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-forest-300 font-semibold mr-1 whitespace-nowrap">Category:</span>
              {[
                { key: 'all', label: `All Crops (${ALL_CROP_CATALOG.length})` },
                { key: 'vegetables', label: 'Vegetables' },
                { key: 'spices', label: 'Spices' },
                { key: 'grains', label: 'Grains & Pulses' },
                { key: 'fruits', label: 'Fruits' },
              ].map((cat) => (
                <button
                  key={cat.key}
                  onClick={() => setCropCategory(cat.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition whitespace-nowrap ${
                    cropCategory === cat.key
                      ? 'bg-emerald-400 text-forest-950'
                      : 'bg-forest-800/80 text-cream-100 hover:bg-forest-700'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-forest-300" />
              <input
                type="text"
                value={cropSearch}
                onChange={(e) => setCropSearch(e.target.value)}
                placeholder="Search any crop..."
                className="w-full rounded-xl bg-forest-800 text-cream-50 placeholder-forest-300 border border-forest-600 pl-8 pr-3 py-1.5 text-xs focus:outline-hidden focus:border-gold-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {filteredCatalogCrops.map((item) => (
              <button
                key={item.commodity}
                onClick={() => {
                  setSelectedCommodity(item.commodity);
                  setSelectedState('all');
                  setSelectedLocation(undefined);
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                  selectedCommodity === item.commodity
                    ? 'bg-gold-400 text-forest-950 shadow-xs'
                    : 'bg-forest-800 text-cream-100 hover:bg-forest-700'
                }`}
              >
                {item.commodity}
              </button>
            ))}
          </div>
        </div>

        {/* Top State & Place (Mandi) Filter Bar */}
        <div className="mt-4 pt-4 border-t border-forest-700/40 flex flex-col sm:flex-row sm:items-center gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-1.5 text-forest-200 font-semibold whitespace-nowrap">
            <Filter className="h-4 w-4 text-gold-400" />
            <span>Filter by Location:</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="flex items-center gap-2">
              <label htmlFor="state-filter" className="text-forest-300 text-xs font-medium">
                State:
              </label>
              <select
                id="state-filter"
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  setSelectedLocation(undefined);
                }}
                className="rounded-xl bg-forest-800 text-cream-50 border border-forest-600 px-3 py-1.5 text-xs sm:text-sm font-semibold focus:outline-hidden focus:border-gold-400 cursor-pointer"
              >
                <option value="all">All States ({availableStates.length})</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="place-filter" className="text-forest-300 text-xs font-medium">
                Place / Mandi:
              </label>
              <select
                id="place-filter"
                value={selectedLocation || ''}
                onChange={(e) => setSelectedLocation(e.target.value || undefined)}
                className="rounded-xl bg-forest-800 text-cream-50 border border-forest-600 px-3 py-1.5 text-xs sm:text-sm font-semibold focus:outline-hidden focus:border-gold-400 cursor-pointer"
              >
                <option value="">All Places ({availablePlaces.length})</option>
                {availablePlaces.map((m) => (
                  <option key={m.id} value={m.market_name}>
                    {m.market_name} — {m.district}, {m.state}
                  </option>
                ))}
              </select>
            </div>

            {(selectedState !== 'all' || selectedLocation) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedState('all');
                  setSelectedLocation(undefined);
                }}
                className="text-xs font-semibold text-gold-300 hover:text-gold-200 underline"
              >
                Reset Location
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      {isLoading || !forecast ? (
        <div className="py-20 text-center text-forest-700 animate-pulse font-medium">
          Fetching real-time prices & forecast models for {selectedCommodity}...
        </div>
      ) : (
        <>
          {/* All Available Crops — Live, Previous & Future Price Board */}
          {allForecasts.length > 0 && (
            <div className="rounded-2xl bg-white p-5 border border-cream-200 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-base font-black text-forest-950 flex items-center gap-2">
                    All Available Crops — Live, Previous &amp; Future Prices
                    <span className="text-xs font-bold bg-forest-100 text-forest-800 px-2.5 py-0.5 rounded-full">
                      {
                        allForecasts.filter((item) => {
                          const cat = ALL_CROP_CATALOG.find(
                            (c) => c.commodity.toLowerCase() === item.commodity.toLowerCase()
                          )?.category;
                          if (cropCategory !== 'all' && cat !== cropCategory) return false;
                          if (
                            cropSearch.trim() &&
                            !item.commodity.toLowerCase().includes(cropSearch.trim().toLowerCase())
                          ) {
                            return false;
                          }
                          return true;
                        }).length
                      }{' '}
                      Crops
                    </span>
                  </h2>
                  <p className="text-xs text-forest-600">
                    Click any crop to inspect its full historical chart, multi-horizon forecast, and mandi breakdown below.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto max-h-72 overflow-y-auto border border-cream-100 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-forest-50 text-forest-800 font-bold sticky top-0">
                    <tr>
                      <th className="px-3.5 py-2.5">Crop</th>
                      <th className="px-3.5 py-2.5">Location (Mandi)</th>
                      <th className="px-3.5 py-2.5 text-right">Previous (Yesterday)</th>
                      <th className="px-3.5 py-2.5 text-right">Today&apos;s Price</th>
                      <th className="px-3.5 py-2.5 text-right">+15d Future</th>
                      <th className="px-3.5 py-2.5 text-right">Outlook</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-100">
                    {allForecasts
                      .filter((item) => {
                        const cat = ALL_CROP_CATALOG.find(
                          (c) => c.commodity.toLowerCase() === item.commodity.toLowerCase()
                        )?.category;
                        if (cropCategory !== 'all' && cat !== cropCategory) return false;
                        if (
                          cropSearch.trim() &&
                          !item.commodity.toLowerCase().includes(cropSearch.trim().toLowerCase())
                        ) {
                          return false;
                        }
                        return true;
                      })
                      .map((item) => {
                        const isSelected =
                          selectedCommodity.toLowerCase() === item.commodity.toLowerCase();
                        return (
                          <tr
                            key={item.commodity}
                            onClick={() => {
                              setSelectedCommodity(item.commodity);
                              setSelectedLocation(undefined);
                            }}
                            className={`cursor-pointer transition ${
                              isSelected ? 'bg-gold-50/70 font-semibold' : 'hover:bg-cream-50'
                            }`}
                          >
                            <td className="px-3.5 py-2.5">
                              <div className="font-bold text-forest-950">{item.commodity}</div>
                              <div className="text-[10px] text-forest-500">{item.variety}</div>
                            </td>
                            <td className="px-3.5 py-2.5 text-forest-700">
                              <div className="flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-forest-500 shrink-0" />
                                <span>{item.location_label}</span>
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 text-right text-forest-600">
                              ₹{item.yesterday_price}/kg
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold text-forest-950">
                              ₹{item.current_price}/kg
                            </td>
                            <td
                              className={`px-3.5 py-2.5 text-right font-black ${
                                item.direction === 'decrease' ? 'text-rose-700' : 'text-emerald-700'
                              }`}
                            >
                              ₹{item.forecast_15d}/kg
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              <span
                                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  item.direction === 'increase'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : item.direction === 'decrease'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {item.direction === 'increase' && <TrendingUp className="h-3 w-3" />}
                                {item.direction === 'decrease' && <TrendingDown className="h-3 w-3" />}
                                {item.direction === 'stable' && <Minus className="h-3 w-3" />}
                                {item.change_percent_15d > 0
                                  ? `+${item.change_percent_15d}%`
                                  : `${item.change_percent_15d}%`}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left 2 Cols: Direction Banner, Previous Prices, Future Cards, Chart & Drivers */}
          <div className="lg:col-span-2 space-y-6">
            {/* Live Source & Direction Callout Banner */}
            <div
              className={`rounded-2xl p-5 border shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
                direction === 'increase'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : direction === 'decrease'
                  ? 'bg-rose-50 border-rose-200 text-rose-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${
                    direction === 'increase'
                      ? 'bg-emerald-600 text-white'
                      : direction === 'decrease'
                      ? 'bg-rose-600 text-white'
                      : 'bg-amber-500 text-white'
                  }`}
                >
                  {direction === 'increase' ? (
                    <TrendingUp className="h-6 w-6" />
                  ) : direction === 'decrease' ? (
                    <TrendingDown className="h-6 w-6" />
                  ) : (
                    <Minus className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider">
                      {forecast.commodity} 15-Day Outlook:
                    </span>
                    <span
                      className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                        direction === 'increase'
                          ? 'bg-emerald-600 text-white'
                          : direction === 'decrease'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-600 text-white'
                      }`}
                    >
                      PRICE WILL {direction.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm font-bold mt-1">
                    {direction === 'increase'
                      ? `Expected to increase by +₹${diff15.toFixed(1)}/kg (+${Math.abs(pct15)}%) from ₹${forecast.current_price}/kg to ₹${forecast.forecast_15d}/kg.`
                      : direction === 'decrease'
                      ? `Expected to decrease by -₹${Math.abs(diff15).toFixed(1)}/kg (-${Math.abs(pct15)}%) from ₹${forecast.current_price}/kg to ₹${forecast.forecast_15d}/kg.`
                      : `Expected to stay stable around ₹${forecast.current_price}–₹${forecast.forecast_15d}/kg.`}
                  </p>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold opacity-90">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Market Location: {forecast.location_label || forecast.region}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right text-[11px] opacity-80 shrink-0">
                <div className="font-bold flex items-center sm:justify-end gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse inline-block" />
                  {forecast.data_source || 'FairFarm Real-Time Engine'}
                </div>
                <div>
                  Updated:{' '}
                  {forecast.last_updated
                    ? new Date(forecast.last_updated).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })
                    : 'Just now'}
                </div>
              </div>
            </div>

            {/* Future Price by Market Location (Top) */}
            {forecast.market_forecasts && forecast.market_forecasts.length > 0 && (
              <div className="rounded-2xl bg-white p-5 border border-cream-200 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <h3 className="text-sm font-black text-forest-950 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-forest-600" />
                    {forecast.commodity} Future Price by Mandi Location
                    {selectedState !== 'all' && (
                      <span className="text-xs font-bold text-forest-700 bg-forest-50 px-2 py-0.5 rounded-full border border-forest-200">
                        {selectedState}
                      </span>
                    )}
                  </h3>
                  <span className="text-[11px] text-forest-500">
                    Click any mandi to inspect its forecast
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {forecast.market_forecasts.map((mf) => {
                    const isActive =
                      forecast.primary_market?.toLowerCase() === mf.market_name.toLowerCase();
                    return (
                      <button
                        key={mf.market_name}
                        type="button"
                        onClick={() => {
                          setSelectedState(mf.state);
                          setSelectedLocation(mf.market_name);
                        }}
                        className={`text-left rounded-xl p-3.5 border transition ${
                          isActive
                            ? 'bg-forest-50 border-forest-600 ring-1 ring-forest-600'
                            : 'bg-cream-50/70 border-cream-200 hover:border-forest-400'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-black text-forest-950">
                              {mf.market_name}
                            </div>
                            <div className="text-[11px] text-forest-600 flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3 text-forest-500" />
                              {[mf.district, mf.state].filter(Boolean).join(', ')}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              mf.direction === 'increase'
                                ? 'bg-emerald-100 text-emerald-800'
                                : mf.direction === 'decrease'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {mf.change_percent_15d > 0
                              ? `+${mf.change_percent_15d}%`
                              : `${mf.change_percent_15d}%`}
                          </span>
                        </div>
                        <div className="mt-2.5 pt-2 border-t border-cream-200/80 flex items-center justify-between text-xs">
                          <span className="text-forest-600">
                            Today: <strong className="text-forest-950">₹{mf.current_price}/kg</strong>
                          </span>
                          <span className="text-forest-600">
                            +15d:{' '}
                            <strong
                              className={
                                mf.direction === 'decrease' ? 'text-rose-700' : 'text-emerald-700'
                              }
                            >
                              ₹{mf.forecast_15d}/kg
                            </strong>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Previous Price History Strip */}
            {forecast.previous_prices && forecast.previous_prices.length > 0 && (
              <div className="rounded-2xl bg-white p-5 border border-cream-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-forest-950 flex items-center gap-2">
                    <History className="h-4 w-4 text-forest-600" />
                    Previous Prices ({forecast.commodity} Historical Benchmark)
                  </h3>
                  <span className="text-[11px] text-forest-500 font-medium">
                    Compared against today&apos;s ₹{forecast.current_price}/kg
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {forecast.previous_prices.map((prev) => {
                    const vsToday = prev.change_percent_vs_today;
                    return (
                      <div
                        key={prev.label}
                        className="rounded-xl bg-cream-50/80 p-3 border border-cream-200"
                      >
                        <div className="text-[10px] font-bold text-forest-500 uppercase">
                          {prev.label}
                        </div>
                        <div className="text-[10px] text-forest-400">{prev.date}</div>
                        <div className="text-lg font-black text-forest-950 mt-1">
                          ₹{prev.price}
                          <span className="text-[10px] font-normal text-forest-600">/kg</span>
                        </div>
                        <div
                          className={`text-[10px] font-bold mt-0.5 ${
                            vsToday > 0
                              ? 'text-emerald-700'
                              : vsToday < 0
                              ? 'text-rose-700'
                              : 'text-forest-500'
                          }`}
                        >
                          Today is {vsToday > 0 ? `+${vsToday}%` : `${vsToday}%`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Horizon Cards: Today + Future */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {/* Current */}
              <div className="rounded-xl bg-white p-4 border-2 border-forest-700 shadow-xs">
                <span className="text-[11px] font-bold text-forest-600 uppercase tracking-wider block">
                  Today&apos;s Live Rate
                </span>
                <span className="text-xl sm:text-2xl font-black text-forest-950 mt-1 block">
                  ₹{forecast.current_price}
                  <span className="text-xs font-normal text-forest-600">/kg</span>
                </span>
                <span className="text-[10px] text-forest-500 mt-1 block">
                  Yesterday: ₹{forecast.yesterday_price ?? forecast.current_price}/kg
                </span>
              </div>

              {/* 7-Day */}
              <div className="rounded-xl bg-white p-4 border border-cream-200 shadow-xs">
                <span className="text-[11px] font-bold text-forest-500 uppercase tracking-wider block">
                  +7 Days Forecast
                </span>
                <span className="text-xl sm:text-2xl font-black text-forest-950 mt-1 block">
                  ₹{forecast.forecast_7d}
                  <span className="text-xs font-normal text-forest-600">/kg</span>
                </span>
                {renderDeltaBadge(
                  forecast.forecast_7d,
                  forecast.current_price,
                  forecast.change_percent_7d
                )}
              </div>

              {/* 15-Day */}
              <div className="rounded-xl bg-forest-50 p-4 border border-forest-300 shadow-xs relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-gold-400 text-forest-950 text-[9px] font-black px-2 py-0.5 rounded-bl-md">
                  KEY HORIZON
                </div>
                <span className="text-[11px] font-bold text-forest-800 uppercase tracking-wider block">
                  +15 Days Forecast
                </span>
                <span className="text-xl sm:text-2xl font-black text-forest-950 mt-1 block">
                  ₹{forecast.forecast_15d}
                  <span className="text-xs font-normal text-forest-600">/kg</span>
                </span>
                {renderDeltaBadge(
                  forecast.forecast_15d,
                  forecast.current_price,
                  forecast.change_percent_15d
                )}
              </div>

              {/* 30-Day */}
              <div className="rounded-xl bg-white p-4 border border-cream-200 shadow-xs">
                <span className="text-[11px] font-bold text-forest-500 uppercase tracking-wider block">
                  +30 Days Forecast
                </span>
                <span className="text-xl sm:text-2xl font-black text-forest-950 mt-1 block">
                  ₹{forecast.forecast_30d}
                  <span className="text-xs font-normal text-forest-600">/kg</span>
                </span>
                {renderDeltaBadge(
                  forecast.forecast_30d,
                  forecast.current_price,
                  forecast.change_percent_30d
                )}
              </div>
            </div>

            {/* Interactive SVG Projection Chart */}
            <div className="rounded-2xl bg-white p-5 sm:p-6 border border-cream-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-cream-100 pb-3">
                <div>
                  <h3 className="text-base font-black text-forest-950 flex items-center gap-2">
                    Previous vs Predicted Price Curve ({forecast.commodity})
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                        direction === 'decrease'
                          ? 'text-rose-700 bg-rose-50 border-rose-200'
                          : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      }`}
                    >
                      {forecast.expected_trend.toUpperCase()} OUTLOOK
                    </span>
                  </h3>
                  <p className="text-xs text-forest-600 mt-0.5">
                    Past market trajectory (left) vs forward projected price band (right) — Confidence {forecast.confidence_score}%.
                  </p>
                </div>
                <div className="text-xs text-forest-500 font-medium">
                  Region: <span className="text-forest-900 font-bold">{forecast.region}</span>
                </div>
              </div>

              {/* SVG Curve */}
              <div className="w-full overflow-x-auto py-2">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="w-full h-52 sm:h-60 select-none"
                >
                  {/* Historical background shading */}
                  {points.length > 0 && (
                    <rect
                      x="30"
                      y="10"
                      width={Math.max(0, getX(splitIdx) - 30)}
                      height={chartHeight - 38}
                      fill="#f8f5ec"
                      rx="6"
                    />
                  )}

                  {/* Grid Lines */}
                  {[0.25, 0.5, 0.75].map((ratio) => {
                    const y = chartHeight - 28 - ratio * (chartHeight - 52);
                    return (
                      <line
                        key={ratio}
                        x1="30"
                        y1={y}
                        x2={chartWidth - 20}
                        y2={y}
                        stroke="#ece4cf"
                        strokeDasharray="4 4"
                      />
                    );
                  })}

                  {/* Future Confidence Band */}
                  {confidencePolygon && (
                    <polygon
                      points={confidencePolygon}
                      fill={direction === 'decrease' ? '#ffe4e6' : '#d1fae5'}
                      opacity="0.55"
                    />
                  )}

                  {/* Today Vertical Divider */}
                  {points.length > 0 && (
                    <line
                      x1={getX(splitIdx)}
                      y1="10"
                      x2={getX(splitIdx)}
                      y2={chartHeight - 28}
                      stroke="#1b382d"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                  )}

                  {/* Historical Line */}
                  {historicalCoords && (
                    <polyline
                      fill="none"
                      stroke="#475569"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={historicalCoords}
                    />
                  )}

                  {/* Future Forecast Line */}
                  {futureCoords && (
                    <polyline
                      fill="none"
                      stroke={direction === 'decrease' ? '#e11d48' : '#059669'}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={futureCoords}
                    />
                  )}

                  {/* Data Points */}
                  {points.map((p, idx) => {
                    const x = getX(idx);
                    const y = getY(p.predicted_price);
                    const isToday = p.day_offset === 0;
                    const isPast = p.day_offset < 0;

                    return (
                      <g key={idx}>
                        <circle
                          cx={x}
                          cy={y}
                          r={isToday ? 6 : 4.5}
                          fill={
                            isToday
                              ? '#e6b422'
                              : isPast
                              ? '#475569'
                              : direction === 'decrease'
                              ? '#e11d48'
                              : '#059669'
                          }
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                        <text
                          x={x}
                          y={y - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="bold"
                          fill="#0d1e18"
                        >
                          ₹{p.predicted_price}
                        </text>
                        <text
                          x={x}
                          y={chartHeight - 8}
                          textAnchor="middle"
                          fontSize="9"
                          fill={isToday ? '#0d1e18' : '#5fa585'}
                          fontWeight={isToday ? 'bold' : 'normal'}
                        >
                          {p.date_label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-forest-500 pt-2 border-t border-cream-100">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-slate-600 inline-block" /> Previous Prices
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-gold-500 inline-block" /> Today
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`h-3 w-3 rounded-full inline-block ${
                        direction === 'decrease' ? 'bg-rose-600' : 'bg-emerald-600'
                      }`}
                    />{' '}
                    Future Forecast
                  </span>
                </div>
                <span>Window: {forecast.peak_window}</span>
              </div>
            </div>

            {/* Seasonal Drivers & Impact Factors */}
            <div className="rounded-2xl bg-white p-5 border border-cream-200 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-forest-950 flex items-center gap-2">
                <Compass className="h-4 w-4 text-forest-600" />
                Live Market & Weather Drivers Influencing {forecast.commodity}
              </h3>
              <ul className="space-y-2">
                {forecast.seasonal_drivers.map((driver, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-forest-800">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-forest-100 text-forest-700 font-bold text-[10px] mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{driver}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Role-Specific Actionable Recommendations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs uppercase tracking-wider">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Farmer Advisory
                </div>
                <h4 className="text-sm font-black text-emerald-950">Harvest & Dispatch Recommendation</h4>
                <p className="text-xs text-emerald-900 leading-relaxed">{forecast.farmer_advisory}</p>
                <div className="pt-2">
                  <Link
                    to="/farmer/listings/new"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:text-emerald-950 hover:underline"
                  >
                    List Produce at Recommended Price <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-xs uppercase tracking-wider">
                  <DollarSign className="h-4 w-4 text-amber-600" /> Commercial Buyer Advisory
                </div>
                <h4 className="text-sm font-black text-amber-950">Procurement & Booking Strategy</h4>
                <p className="text-xs text-amber-900 leading-relaxed">{forecast.buyer_advisory}</p>
                <div className="pt-2">
                  <Link
                    to="/marketplace"
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 hover:text-amber-950 hover:underline"
                  >
                    Explore Grower Listings Now <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Right Col: Interactive AgriForecast Chatbot */}
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-cream-200 shadow-xs overflow-hidden flex flex-col h-[650px]">
              <div className="bg-forest-900 p-4 text-cream-50 flex items-center gap-2.5 border-b border-forest-800">
                <div className="h-9 w-9 rounded-xl bg-gold-500 text-forest-950 flex items-center justify-center font-bold">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    AgriForecast AI Advisor
                    <span className="h-2 w-2 rounded-full bg-gold-400 animate-ping" />
                  </h3>
                  <p className="text-[11px] text-forest-200">Real-time price & harvest planning</p>
                </div>
              </div>

              {/* Quick Prompt Pills */}
              <div className="bg-forest-50 p-2.5 border-b border-forest-100 flex gap-1.5 overflow-x-auto text-[11px]">
                <button
                  onClick={() => handleSendMessage(`Will ${selectedCommodity} price increase or decrease?`)}
                  className="rounded-lg bg-white px-2.5 py-1 text-forest-800 border border-forest-200 hover:bg-forest-100 transition whitespace-nowrap shadow-2xs"
                >
                  Increase or Decrease?
                </button>
                <button
                  onClick={() => handleSendMessage(`What was the previous price of ${selectedCommodity}?`)}
                  className="rounded-lg bg-white px-2.5 py-1 text-forest-800 border border-forest-200 hover:bg-forest-100 transition whitespace-nowrap shadow-2xs"
                >
                  Previous Prices?
                </button>
                <button
                  onClick={() => handleSendMessage(`Should I harvest ${selectedCommodity} now or wait?`)}
                  className="rounded-lg bg-white px-2.5 py-1 text-forest-800 border border-forest-200 hover:bg-forest-100 transition whitespace-nowrap shadow-2xs"
                >
                  Harvest Timing?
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
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                        msg.sender === 'user'
                          ? 'bg-forest-700 text-white rounded-br-none'
                          : 'bg-white text-forest-950 border border-cream-200 rounded-bl-none'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-forest-400 mt-1 px-1">{msg.timestamp}</span>
                  </div>
                ))}
                {isBotThinking && (
                  <div className="flex items-center gap-1.5 text-xs text-forest-600 bg-white rounded-xl p-2.5 border border-cream-200 self-start animate-pulse">
                    <Sparkles className="h-3.5 w-3.5 text-gold-500" />
                    Analyzing live market & historical series...
                  </div>
                )}
              </div>

              {/* Chat Input */}
              <div className="p-3 bg-white border-t border-cream-200 flex items-center gap-2">
                <input
                  type="text"
                  placeholder={`Ask about ${selectedCommodity} history or forecast...`}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  className="flex-1 rounded-xl bg-cream-50 px-3.5 py-2 text-xs text-forest-950 border border-cream-200 focus:outline-hidden focus:border-forest-600 focus:bg-white transition"
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={!chatInput.trim()}
                  className="h-8 w-8 rounded-xl bg-forest-700 text-cream-50 flex items-center justify-center hover:bg-forest-800 disabled:opacity-40 transition shadow-xs"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  );
};
