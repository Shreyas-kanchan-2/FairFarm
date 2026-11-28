import { MandiPrice, PriceForecast, CropForecastSummary } from '../types';

export const MANDI_PRICES_DATA: MandiPrice[] = [
  {
    id: 'mp-tomato-pune',
    commodity: 'Tomato',
    variety: 'Hybrid Tomato (Vaishnavi)',
    category: 'vegetables',
    state: 'Maharashtra',
    district: 'Pune',
    market_name: 'Pune APMC (Gultekdi)',
    min_price: 28,
    max_price: 38,
    modal_price: 34,
    unit: 'kg',
    daily_change_percent: 4.2,
    arrivals_quintal: 3420,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'up',
  },
  {
    id: 'mp-tomato-kolar',
    commodity: 'Tomato',
    variety: 'Local Kolar Hybrid',
    category: 'vegetables',
    state: 'Karnataka',
    district: 'Kolar',
    market_name: 'Kolar APMC Mandi',
    min_price: 26,
    max_price: 36,
    modal_price: 32,
    unit: 'kg',
    daily_change_percent: 3.5,
    arrivals_quintal: 5120,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'up',
  },
  {
    id: 'mp-tomato-nashik',
    commodity: 'Tomato',
    variety: 'Pimpalgaon Red',
    category: 'vegetables',
    state: 'Maharashtra',
    district: 'Nashik',
    market_name: 'Pimpalgaon Baswant APMC',
    min_price: 25,
    max_price: 35,
    modal_price: 31,
    unit: 'kg',
    daily_change_percent: 1.8,
    arrivals_quintal: 4200,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'up',
  },
  {
    id: 'mp-onion-lasalgaon',
    commodity: 'Onion',
    variety: 'Red Onion (Garva)',
    category: 'vegetables',
    state: 'Maharashtra',
    district: 'Nashik',
    market_name: 'Lasalgaon APMC',
    min_price: 22,
    max_price: 32,
    modal_price: 28,
    unit: 'kg',
    daily_change_percent: 2.1,
    arrivals_quintal: 6800,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'up',
  },
  {
    id: 'mp-onion-pune',
    commodity: 'Onion',
    variety: 'Local Red Onion',
    category: 'vegetables',
    state: 'Maharashtra',
    district: 'Pune',
    market_name: 'Pune APMC (Gultekdi)',
    min_price: 24,
    max_price: 33,
    modal_price: 29,
    unit: 'kg',
    daily_change_percent: 1.5,
    arrivals_quintal: 4600,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'up',
  },
  {
    id: 'mp-potato-agra',
    commodity: 'Potato',
    variety: 'Kufri Jyoti / Chipsona',
    category: 'vegetables',
    state: 'Uttar Pradesh',
    district: 'Agra',
    market_name: 'Agra Mandi Hub',
    min_price: 17,
    max_price: 23,
    modal_price: 20,
    unit: 'kg',
    daily_change_percent: -1.2,
    arrivals_quintal: 8900,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'down',
  },
  {
    id: 'mp-potato-pune',
    commodity: 'Potato',
    variety: 'Manchar Pukhraj',
    category: 'vegetables',
    state: 'Maharashtra',
    district: 'Pune',
    market_name: 'Manchar APMC Mandi',
    min_price: 19,
    max_price: 25,
    modal_price: 22,
    unit: 'kg',
    daily_change_percent: -0.8,
    arrivals_quintal: 3100,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'down',
  },
  {
    id: 'mp-wheat-khanna',
    commodity: 'Wheat',
    variety: 'PBW 343 / Sharbati',
    category: 'grains',
    state: 'Punjab',
    district: 'Ludhiana',
    market_name: 'Khanna Grain Market',
    min_price: 27,
    max_price: 32,
    modal_price: 29.5,
    unit: 'kg',
    daily_change_percent: 0.9,
    arrivals_quintal: 5400,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'stable',
  },
  {
    id: 'mp-rice-karnal',
    commodity: 'Basmati Rice',
    variety: 'Pusa 1121 Raw',
    category: 'grains',
    state: 'Haryana',
    district: 'Karnal',
    market_name: 'Karnal Grain Mandi',
    min_price: 58,
    max_price: 72,
    modal_price: 64,
    unit: 'kg',
    daily_change_percent: 1.4,
    arrivals_quintal: 3100,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'up',
  },
  {
    id: 'mp-chilli-byadagi',
    commodity: 'Green Chilli',
    variety: 'G-4 / Jwala',
    category: 'vegetables',
    state: 'Karnataka',
    district: 'Haveri',
    market_name: 'Byadagi APMC Mandi',
    min_price: 50,
    max_price: 68,
    modal_price: 60,
    unit: 'kg',
    daily_change_percent: 5.6,
    arrivals_quintal: 1450,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'up',
  },
  {
    id: 'mp-soybean-latur',
    commodity: 'Soybean',
    variety: 'Yellow Soy JS 335',
    category: 'oilseeds',
    state: 'Maharashtra',
    district: 'Latur',
    market_name: 'Latur APMC Mandi',
    min_price: 43,
    max_price: 49,
    modal_price: 46.5,
    unit: 'kg',
    daily_change_percent: -0.4,
    arrivals_quintal: 4120,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'stable',
  },
  {
    id: 'mp-ginger-shimoga',
    commodity: 'Ginger',
    variety: 'Green Fresh Ginger (Maran)',
    category: 'spices',
    state: 'Karnataka',
    district: 'Shimoga',
    market_name: 'Shimoga APMC',
    min_price: 74,
    max_price: 96,
    modal_price: 85,
    unit: 'kg',
    daily_change_percent: 3.2,
    arrivals_quintal: 870,
    arrival_date: new Date().toISOString().split('T')[0],
    trend: 'up',
  },
  // Additional States & Mandis across India
  { id: 'mp-tomato-bengaluru', commodity: 'Tomato', variety: 'Nati / Hybrid', category: 'vegetables', state: 'Karnataka', district: 'Bengaluru', market_name: 'Bengaluru Binny Mill APMC', min_price: 29, max_price: 39, modal_price: 35, unit: 'kg', daily_change_percent: 3.9, arrivals_quintal: 3800, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-tomato-madanapalle', commodity: 'Tomato', variety: 'Desi Red', category: 'vegetables', state: 'Andhra Pradesh', district: 'Annamayya', market_name: 'Madanapalle Tomato Market', min_price: 24, max_price: 34, modal_price: 30, unit: 'kg', daily_change_percent: 2.7, arrivals_quintal: 6200, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-tomato-hyderabad', commodity: 'Tomato', variety: 'Hybrid', category: 'vegetables', state: 'Telangana', district: 'Hyderabad', market_name: 'Bowenpally Market Yard', min_price: 28, max_price: 37, modal_price: 33.5, unit: 'kg', daily_change_percent: 3.1, arrivals_quintal: 2900, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-tomato-ahmedabad', commodity: 'Tomato', variety: 'Desi / Hybrid', category: 'vegetables', state: 'Gujarat', district: 'Ahmedabad', market_name: 'Ahmedabad Jamalpur APMC', min_price: 27, max_price: 36, modal_price: 32.5, unit: 'kg', daily_change_percent: 2.4, arrivals_quintal: 2650, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-tomato-indore', commodity: 'Tomato', variety: 'Malwa Hybrid', category: 'vegetables', state: 'Madhya Pradesh', district: 'Indore', market_name: 'Indore Choithram Mandi', min_price: 24, max_price: 33, modal_price: 29.5, unit: 'kg', daily_change_percent: 1.9, arrivals_quintal: 3100, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-tomato-coimbatore', commodity: 'Tomato', variety: 'Nadu Tomato', category: 'vegetables', state: 'Tamil Nadu', district: 'Coimbatore', market_name: 'Coimbatore MGR Market', min_price: 27, max_price: 37, modal_price: 33, unit: 'kg', daily_change_percent: 3.0, arrivals_quintal: 2400, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-tomato-jaipur', commodity: 'Tomato', variety: 'Hybrid', category: 'vegetables', state: 'Rajasthan', district: 'Jaipur', market_name: 'Jaipur Muhana Mandi', min_price: 26, max_price: 35, modal_price: 31.5, unit: 'kg', daily_change_percent: 2.2, arrivals_quintal: 2100, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-onion-indore', commodity: 'Onion', variety: 'Malwa Red Onion', category: 'vegetables', state: 'Madhya Pradesh', district: 'Indore', market_name: 'Indore Devi Ahilya Mandi', min_price: 21, max_price: 30, modal_price: 26.5, unit: 'kg', daily_change_percent: 1.8, arrivals_quintal: 5200, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-onion-mahuva', commodity: 'Onion', variety: 'Bhavnagar Red / White', category: 'vegetables', state: 'Gujarat', district: 'Bhavnagar', market_name: 'Mahuva APMC Mandi', min_price: 23, max_price: 31, modal_price: 27.5, unit: 'kg', daily_change_percent: 2.0, arrivals_quintal: 4100, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-onion-hubballi', commodity: 'Onion', variety: 'Telagi Red', category: 'vegetables', state: 'Karnataka', district: 'Dharwad', market_name: 'Hubballi APMC', min_price: 24, max_price: 33, modal_price: 29.5, unit: 'kg', daily_change_percent: 2.5, arrivals_quintal: 3300, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-onion-alwar', commodity: 'Onion', variety: 'Alwar Red', category: 'vegetables', state: 'Rajasthan', district: 'Alwar', market_name: 'Alwar Krishi Upaj Mandi', min_price: 22, max_price: 30, modal_price: 26, unit: 'kg', daily_change_percent: 1.2, arrivals_quintal: 3900, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-onion-kurnool', commodity: 'Onion', variety: 'Kurnool Red', category: 'vegetables', state: 'Andhra Pradesh', district: 'Kurnool', market_name: 'Kurnool Market Yard', min_price: 23, max_price: 31, modal_price: 27, unit: 'kg', daily_change_percent: 1.6, arrivals_quintal: 2800, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-potato-hooghly', commodity: 'Potato', variety: 'Jyoti Bengal', category: 'vegetables', state: 'West Bengal', district: 'Hooghly', market_name: 'Tarakeswar Cold Belt Mandi', min_price: 16, max_price: 22, modal_price: 19, unit: 'kg', daily_change_percent: -1.5, arrivals_quintal: 7400, arrival_date: new Date().toISOString().split('T')[0], trend: 'down' },
  { id: 'mp-potato-jalandhar', commodity: 'Potato', variety: 'Kufri Pukhraj', category: 'vegetables', state: 'Punjab', district: 'Jalandhar', market_name: 'Jalandhar Maqsudan Mandi', min_price: 15.5, max_price: 21, modal_price: 18.5, unit: 'kg', daily_change_percent: -1.1, arrivals_quintal: 6200, arrival_date: new Date().toISOString().split('T')[0], trend: 'down' },
  { id: 'mp-potato-deesa', commodity: 'Potato', variety: 'LR / Chipsona', category: 'vegetables', state: 'Gujarat', district: 'Banaskantha', market_name: 'Deesa APMC', min_price: 18, max_price: 24, modal_price: 21, unit: 'kg', daily_change_percent: -0.6, arrivals_quintal: 4800, arrival_date: new Date().toISOString().split('T')[0], trend: 'down' },
  { id: 'mp-potato-patna', commodity: 'Potato', variety: 'Desi Lal', category: 'vegetables', state: 'Bihar', district: 'Patna', market_name: 'Patna Mussallahpur Mandi', min_price: 18, max_price: 24, modal_price: 21.5, unit: 'kg', daily_change_percent: -0.9, arrivals_quintal: 3500, arrival_date: new Date().toISOString().split('T')[0], trend: 'down' },
  { id: 'mp-wheat-karnal', commodity: 'Wheat', variety: 'HD 2967', category: 'grains', state: 'Haryana', district: 'Karnal', market_name: 'Karnal Anaj Mandi', min_price: 27.5, max_price: 32.5, modal_price: 30, unit: 'kg', daily_change_percent: 1.1, arrivals_quintal: 4900, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-wheat-sehore', commodity: 'Wheat', variety: 'MP Sharbati', category: 'grains', state: 'Madhya Pradesh', district: 'Sehore', market_name: 'Sehore Krishi Upaj Mandi', min_price: 30, max_price: 36, modal_price: 33, unit: 'kg', daily_change_percent: 1.4, arrivals_quintal: 4200, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-wheat-kanpur', commodity: 'Wheat', variety: 'Dara / Lokwan', category: 'grains', state: 'Uttar Pradesh', district: 'Kanpur', market_name: 'Kanpur Naubasta Mandi', min_price: 26.5, max_price: 31, modal_price: 28.5, unit: 'kg', daily_change_percent: 0.7, arrivals_quintal: 5100, arrival_date: new Date().toISOString().split('T')[0], trend: 'stable' },
  { id: 'mp-wheat-kota', commodity: 'Wheat', variety: 'Raj 1482 / Lokwan', category: 'grains', state: 'Rajasthan', district: 'Kota', market_name: 'Kota Bhama Shah Mandi', min_price: 27, max_price: 32, modal_price: 29, unit: 'kg', daily_change_percent: 0.8, arrivals_quintal: 3800, arrival_date: new Date().toISOString().split('T')[0], trend: 'stable' },
  { id: 'mp-rice-amritsar', commodity: 'Basmati Rice', variety: 'Pusa 1121 / 1509', category: 'grains', state: 'Punjab', district: 'Amritsar', market_name: 'Amritsar Bhagtanwala Mandi', min_price: 56, max_price: 70, modal_price: 62.5, unit: 'kg', daily_change_percent: 1.2, arrivals_quintal: 3600, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-rice-raisen', commodity: 'Basmati Rice', variety: 'MP Pusa Basmati', category: 'grains', state: 'Madhya Pradesh', district: 'Raisen', market_name: 'Raisen Grain Mandi', min_price: 55, max_price: 68, modal_price: 61, unit: 'kg', daily_change_percent: 1.0, arrivals_quintal: 2200, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-rice-saharanpur', commodity: 'Basmati Rice', variety: '1509 Steam', category: 'grains', state: 'Uttar Pradesh', district: 'Saharanpur', market_name: 'Saharanpur Naveen Mandi', min_price: 57, max_price: 69, modal_price: 63, unit: 'kg', daily_change_percent: 1.3, arrivals_quintal: 2400, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-chilli-guntur', commodity: 'Green Chilli', variety: 'Teja / Sannam', category: 'vegetables', state: 'Andhra Pradesh', district: 'Guntur', market_name: 'Guntur Mirchi Yard', min_price: 48, max_price: 64, modal_price: 57, unit: 'kg', daily_change_percent: 4.8, arrivals_quintal: 3200, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-chilli-khammam', commodity: 'Green Chilli', variety: 'Wonder Hot', category: 'vegetables', state: 'Telangana', district: 'Khammam', market_name: 'Khammam Agricultural Market', min_price: 49, max_price: 65, modal_price: 58, unit: 'kg', daily_change_percent: 4.2, arrivals_quintal: 2100, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-chilli-nashik', commodity: 'Green Chilli', variety: 'Sitara / Jwala', category: 'vegetables', state: 'Maharashtra', district: 'Nashik', market_name: 'Nashik APMC', min_price: 52, max_price: 69, modal_price: 61.5, unit: 'kg', daily_change_percent: 5.1, arrivals_quintal: 1650, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
  { id: 'mp-chilli-vadodara', commodity: 'Green Chilli', variety: 'G-4 Green', category: 'vegetables', state: 'Gujarat', district: 'Vadodara', market_name: 'Vadodara Sayajipura APMC', min_price: 50, max_price: 66, modal_price: 59, unit: 'kg', daily_change_percent: 4.0, arrivals_quintal: 1350, arrival_date: new Date().toISOString().split('T')[0], trend: 'up' },
];

export const PRICE_FORECASTS_DATA: Record<string, PriceForecast> = {
  Tomato: {
    commodity: 'Tomato',
    variety: 'Hybrid Tomato',
    region: 'Western & Southern India',
    current_price: 34,
    forecast_7d: 38.5,
    forecast_15d: 42.0,
    forecast_30d: 31.0,
    forecast_60d: 26.5,
    confidence_score: 92,
    peak_window: 'Next 10–16 days',
    expected_trend: 'bullish',
    seasonal_drivers: [
      'Pre-monsoon transit disruptions and high summer heat reducing fruit setting in Kolar belt',
      'High restaurant and hospitality procurement ahead of weekend festival runs',
      'Fresh transplant harvest from Nashik plateau expected in 25–30 days, which will cool market prices',
    ],
    farmer_advisory:
      'Recommended Action: Harvest and dispatch current mature clusters over the next 10 to 14 days to lock in peak margins of ₹38–₹42/kg. Avoid delaying beyond Day 20 when northern inflows start dampening rates.',
    buyer_advisory:
      'Procurement Strategy: Procure essential inventory directly through FairFarm forward contracts now. Spot prices will be elevated for 2 weeks before easing back towards ₹30/kg in late month.',
    trend_points: [
      { day_offset: -14, date_label: '2 Wks Ago', predicted_price: 27.5, confidence_low: 26, confidence_high: 29 },
      { day_offset: -7, date_label: '1 Wk Ago', predicted_price: 30.0, confidence_low: 29, confidence_high: 31.5 },
      { day_offset: 0, date_label: 'Today', predicted_price: 34.0, confidence_low: 33, confidence_high: 35 },
      { day_offset: 7, date_label: '+7 Days', predicted_price: 38.5, confidence_low: 36, confidence_high: 41 },
      { day_offset: 15, date_label: '+15 Days (Peak)', predicted_price: 42.0, confidence_low: 39, confidence_high: 45 },
      { day_offset: 30, date_label: '+30 Days', predicted_price: 31.0, confidence_low: 28, confidence_high: 34 },
      { day_offset: 60, date_label: '+60 Days', predicted_price: 26.5, confidence_low: 23, confidence_high: 30 },
    ],
  },
  Onion: {
    commodity: 'Onion',
    variety: 'Red Onion (Nasik)',
    region: 'Maharashtra & Central Mandis',
    current_price: 28.5,
    forecast_7d: 29.5,
    forecast_15d: 32.0,
    forecast_30d: 27.0,
    forecast_60d: 24.0,
    confidence_score: 89,
    peak_window: 'Next 12–18 days',
    expected_trend: 'bullish',
    seasonal_drivers: [
      'Late Rabi storage stock drawing down with low transit sprouting',
      'Stable export minimum values supporting baseline wholesale rates',
      'Early Kharif arrivals scheduled to land across regional mandis starting late next month',
    ],
    farmer_advisory:
      'Recommended Action: Release well-cured storage onions in staggered lots across Days 10–18. Premium grade will fetch ₹30–₹33/kg directly from urban supermarket buyers.',
    buyer_advisory:
      'Procurement Strategy: Stagger spot buys and secure 15-day supply agreements on FairFarm to avoid open mandi brokerage surcharges.',
    trend_points: [
      { day_offset: -14, date_label: '2 Wks Ago', predicted_price: 25.0, confidence_low: 24, confidence_high: 26.5 },
      { day_offset: -7, date_label: '1 Wk Ago', predicted_price: 26.8, confidence_low: 25.5, confidence_high: 28 },
      { day_offset: 0, date_label: 'Today', predicted_price: 28.5, confidence_low: 27.5, confidence_high: 29.5 },
      { day_offset: 7, date_label: '+7 Days', predicted_price: 29.5, confidence_low: 28, confidence_high: 31.5 },
      { day_offset: 15, date_label: '+15 Days (Peak)', predicted_price: 32.0, confidence_low: 30, confidence_high: 34.5 },
      { day_offset: 30, date_label: '+30 Days', predicted_price: 27.0, confidence_low: 25, confidence_high: 29 },
      { day_offset: 60, date_label: '+60 Days', predicted_price: 24.0, confidence_low: 21, confidence_high: 27 },
    ],
  },
  Potato: {
    commodity: 'Potato',
    variety: 'Kufri Jyoti / Chipsona',
    region: 'North & Western Belts',
    current_price: 22.0,
    forecast_7d: 21.0,
    forecast_15d: 19.8,
    forecast_30d: 19.0,
    forecast_60d: 21.5,
    confidence_score: 94,
    peak_window: 'Gradual softening then steady in Day 45',
    expected_trend: 'bearish',
    seasonal_drivers: [
      'Cold storage capacity release at 92% across Agra, Aligarh, and Punjab warehouses',
      'High market supply volume absorbing demand from food processing units',
    ],
    farmer_advisory:
      'Recommended Action: Clear ready table potato inventory promptly. Take advantage of FairFarm Shared Transport to eliminate middleman unloading deductions.',
    buyer_advisory:
      'Procurement Strategy: Favorable buyer market with ample supply. Ideal period to negotiate bulk procurement for restaurants and chips manufacturers.',
    trend_points: [
      { day_offset: -14, date_label: '2 Wks Ago', predicted_price: 24.0, confidence_low: 23, confidence_high: 25 },
      { day_offset: -7, date_label: '1 Wk Ago', predicted_price: 23.2, confidence_low: 22, confidence_high: 24 },
      { day_offset: 0, date_label: 'Today', predicted_price: 22.0, confidence_low: 21, confidence_high: 23 },
      { day_offset: 7, date_label: '+7 Days', predicted_price: 21.0, confidence_low: 20, confidence_high: 22 },
      { day_offset: 15, date_label: '+15 Days', predicted_price: 19.8, confidence_low: 18.5, confidence_high: 21 },
      { day_offset: 30, date_label: '+30 Days', predicted_price: 19.0, confidence_low: 17.5, confidence_high: 20.5 },
      { day_offset: 60, date_label: '+60 Days', predicted_price: 21.5, confidence_low: 19.5, confidence_high: 23.5 },
    ],
  },
  Wheat: {
    commodity: 'Wheat',
    variety: 'Sharbati / Lokwan',
    region: 'Central & Northern Markets',
    current_price: 29.5,
    forecast_7d: 30.2,
    forecast_15d: 31.0,
    forecast_30d: 31.8,
    forecast_60d: 32.5,
    confidence_score: 93,
    peak_window: 'Steady upward trend',
    expected_trend: 'bullish',
    seasonal_drivers: [
      'Flour mills and packaged atta brands actively accumulating inventory',
      'Government procurement targets maintaining firm floor prices across mandis',
    ],
    farmer_advisory:
      'Recommended Action: Holding dry, well-aerated grain can yield 6–10% higher returns in 45–60 days.',
    buyer_advisory:
      'Procurement Strategy: Accumulate inventory at current ₹29–₹30/kg levels before further gradual appreciation.',
    trend_points: [
      { day_offset: -14, date_label: '2 Wks Ago', predicted_price: 28.5, confidence_low: 28, confidence_high: 29 },
      { day_offset: -7, date_label: '1 Wk Ago', predicted_price: 29.0, confidence_low: 28.5, confidence_high: 29.5 },
      { day_offset: 0, date_label: 'Today', predicted_price: 29.5, confidence_low: 29, confidence_high: 30 },
      { day_offset: 7, date_label: '+7 Days', predicted_price: 30.2, confidence_low: 29.5, confidence_high: 31 },
      { day_offset: 15, date_label: '+15 Days', predicted_price: 31.0, confidence_low: 30, confidence_high: 32 },
      { day_offset: 30, date_label: '+30 Days', predicted_price: 31.8, confidence_low: 30.5, confidence_high: 33 },
      { day_offset: 60, date_label: '+60 Days', predicted_price: 32.5, confidence_low: 31, confidence_high: 34 },
    ],
  },
  'Green Chilli': {
    commodity: 'Green Chilli',
    variety: 'G-4 / Jwala',
    region: 'Southern & Western Hubs',
    current_price: 60.0,
    forecast_7d: 64.5,
    forecast_15d: 68.0,
    forecast_30d: 55.0,
    forecast_60d: 48.0,
    confidence_score: 88,
    peak_window: 'Next 10–14 days',
    expected_trend: 'bullish',
    seasonal_drivers: [
      'Intense summer temperatures causing blossom drop in key cultivation belts',
      'Tight local arrivals with strong urban retail demand for fresh green pods',
    ],
    farmer_advisory:
      'Recommended Action: Stagger pickings twice a week to capture immediate ₹60–₹68/kg market rates.',
    buyer_advisory:
      'Procurement Strategy: Direct farmer dispatch reduces in-transit wilting and shrinkage by up to 12%.',
    trend_points: [
      { day_offset: -14, date_label: '2 Wks Ago', predicted_price: 52.0, confidence_low: 50, confidence_high: 54 },
      { day_offset: -7, date_label: '1 Wk Ago', predicted_price: 56.0, confidence_low: 54, confidence_high: 58 },
      { day_offset: 0, date_label: 'Today', predicted_price: 60.0, confidence_low: 58, confidence_high: 62 },
      { day_offset: 7, date_label: '+7 Days', predicted_price: 64.5, confidence_low: 61, confidence_high: 68 },
      { day_offset: 15, date_label: '+15 Days (Peak)', predicted_price: 68.0, confidence_low: 64, confidence_high: 73 },
      { day_offset: 30, date_label: '+30 Days', predicted_price: 55.0, confidence_low: 50, confidence_high: 60 },
      { day_offset: 60, date_label: '+60 Days', predicted_price: 48.0, confidence_low: 42, confidence_high: 54 },
    ],
  },
};

function formatShortDate(daysOffset: number): string {
  const dt = new Date(Date.now() + daysOffset * 86400000);
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function pctDiff(nextVal: number, prevVal: number): number {
  if (!prevVal) return 0;
  return Math.round(((nextVal - prevVal) / prevVal) * 1000) / 10;
}

function enrichForecastWithRealtimeFields(
  baseForecast: PriceForecast,
  location?: string,
  stateFilter?: string
): PriceForecast {
  const allCommodityMandis = MANDI_PRICES_DATA.filter(
    (m) => m.commodity.toLowerCase() === baseForecast.commodity.toLowerCase()
  );
  const stateMandis =
    stateFilter && stateFilter !== 'all'
      ? allCommodityMandis.filter((m) => m.state.toLowerCase() === stateFilter.toLowerCase())
      : allCommodityMandis;
  const matchingMandis = stateMandis.length > 0 ? stateMandis : allCommodityMandis;

  const selectedMandi = location
    ? matchingMandis.find(
        (m) =>
          m.market_name.toLowerCase().includes(location.toLowerCase()) ||
          m.district.toLowerCase().includes(location.toLowerCase()) ||
          m.state.toLowerCase().includes(location.toLowerCase())
      )
    : matchingMandis[0];

  const ratio7 = baseForecast.forecast_7d / Math.max(baseForecast.current_price, 1);
  const ratio15 = baseForecast.forecast_15d / Math.max(baseForecast.current_price, 1);
  const ratio30 = baseForecast.forecast_30d / Math.max(baseForecast.current_price, 1);
  const ratio60 = baseForecast.forecast_60d / Math.max(baseForecast.current_price, 1);

  const cur = selectedMandi ? selectedMandi.modal_price : baseForecast.current_price;
  const f7 = Math.round(cur * ratio7 * 10) / 10;
  const f15 = Math.round(cur * ratio15 * 10) / 10;
  const f30 = Math.round(cur * ratio30 * 10) / 10;
  const f60 = Math.round(cur * ratio60 * 10) / 10;

  const p30 = Math.round(cur * (baseForecast.expected_trend === 'bearish' ? 1.11 : 0.86) * 10) / 10;
  const scale = cur / Math.max(baseForecast.current_price, 1);
  const p14 =
    Math.round(
      ((baseForecast.trend_points.find((p) => p.day_offset === -14)?.predicted_price ??
        baseForecast.current_price * 0.91) *
        scale) *
        10
    ) / 10;
  const p7 =
    Math.round(
      ((baseForecast.trend_points.find((p) => p.day_offset === -7)?.predicted_price ??
        baseForecast.current_price * 0.95) *
        scale) *
        10
    ) / 10;
  const p3 = Math.round(((p7 + cur) / 2) * 10) / 10;
  const p1 = Math.round((cur - (cur - p7) / 7) * 10) / 10;

  const chg7 = pctDiff(f7, cur);
  const chg15 = pctDiff(f15, cur);
  const chg30 = pctDiff(f30, cur);

  const direction: 'increase' | 'decrease' | 'stable' =
    chg15 >= 1.5 ? 'increase' : chg15 <= -1.5 ? 'decrease' : 'stable';

  const previous_prices = [
    { label: '30 Days Ago', date: formatShortDate(-30), price: p30, change_percent_vs_today: pctDiff(cur, p30) },
    { label: '2 Wks Ago', date: formatShortDate(-14), price: p14, change_percent_vs_today: pctDiff(cur, p14) },
    { label: '1 Wk Ago', date: formatShortDate(-7), price: p7, change_percent_vs_today: pctDiff(cur, p7) },
    { label: '3 Days Ago', date: formatShortDate(-3), price: p3, change_percent_vs_today: pctDiff(cur, p3) },
    { label: 'Yesterday', date: formatShortDate(-1), price: p1, change_percent_vs_today: pctDiff(cur, p1) },
  ];

  const trend_points = baseForecast.trend_points.map((pt) => {
    const scaledPrice = Math.round(pt.predicted_price * scale * 10) / 10;
    return {
      ...pt,
      predicted_price: pt.day_offset === 0 ? cur : scaledPrice,
      confidence_low: Math.round(pt.confidence_low * scale * 10) / 10,
      confidence_high: Math.round(pt.confidence_high * scale * 10) / 10,
      is_historical: pt.day_offset < 0,
      date_label:
        pt.day_offset === 0
          ? 'Today'
          : pt.day_offset < 0
          ? formatShortDate(pt.day_offset)
          : `+${pt.day_offset}d (${formatShortDate(pt.day_offset)})`,
    };
  });

  const market_forecasts = matchingMandis.map((m) => {
    const mf7 = Math.round(m.modal_price * ratio7 * 10) / 10;
    const mf15 = Math.round(m.modal_price * ratio15 * 10) / 10;
    const mChg15 = pctDiff(mf15, m.modal_price);
    const mDir: 'increase' | 'decrease' | 'stable' =
      mChg15 >= 1.5 ? 'increase' : mChg15 <= -1.5 ? 'decrease' : 'stable';
    return {
      market_name: m.market_name,
      district: m.district,
      state: m.state,
      current_price: m.modal_price,
      forecast_7d: mf7,
      forecast_15d: mf15,
      change_percent_15d: mChg15,
      direction: mDir,
    };
  });

  const primary_market = selectedMandi?.market_name || `${baseForecast.region} Benchmark Mandi`;
  const district = selectedMandi?.district || '';
  const state = selectedMandi?.state || baseForecast.region;
  const location_label = [primary_market, district, state].filter(Boolean).join(', ');

  return {
    ...baseForecast,
    current_price: cur,
    forecast_7d: f7,
    forecast_15d: f15,
    forecast_30d: f30,
    forecast_60d: f60,
    primary_market,
    district,
    state,
    location_label,
    market_forecasts,
    yesterday_price: p1,
    last_week_price: p7,
    last_month_price: p30,
    previous_prices,
    change_percent_7d: chg7,
    change_percent_15d: chg15,
    change_percent_30d: chg30,
    direction,
    trend_points,
    data_source: 'FairFarm Local Market Engine (Offline Fallback)',
    last_updated: new Date().toISOString(),
    is_live: false,
  };
}

export const ALL_CROP_CATALOG: {
  commodity: string;
  category: 'vegetables' | 'spices' | 'grains' | 'fruits';
  variety: string;
  base: number;
  bias: number;
  primary_market: string;
  district: string;
  state: string;
}[] = [
  { commodity: 'Tomato', category: 'vegetables', variety: 'Hybrid Tomato (Vaishnavi)', base: 34, bias: 0.09, primary_market: 'Pune APMC (Gultekdi)', district: 'Pune', state: 'Maharashtra' },
  { commodity: 'Onion', category: 'vegetables', variety: 'Red Onion (Lasalgaon)', base: 28.5, bias: 0.06, primary_market: 'Lasalgaon APMC', district: 'Nashik', state: 'Maharashtra' },
  { commodity: 'Potato', category: 'vegetables', variety: 'Kufri Jyoti / Chipsona', base: 22, bias: -0.07, primary_market: 'Agra Mandi Hub', district: 'Agra', state: 'Uttar Pradesh' },
  { commodity: 'Green Chilli', category: 'vegetables', variety: 'G-4 / Jwala', base: 60, bias: 0.08, primary_market: 'Byadagi APMC Mandi', district: 'Haveri', state: 'Karnataka' },
  { commodity: 'Cauliflower', category: 'vegetables', variety: 'Snowball / Pusa Katki', base: 26, bias: -0.05, primary_market: 'Pune APMC (Gultekdi)', district: 'Pune', state: 'Maharashtra' },
  { commodity: 'Cabbage', category: 'vegetables', variety: 'Green Express', base: 18, bias: -0.04, primary_market: 'Belagavi APMC', district: 'Belagavi', state: 'Karnataka' },
  { commodity: 'Brinjal', category: 'vegetables', variety: 'Manjari Gota / Purple Round', base: 30, bias: 0.05, primary_market: 'Pune APMC (Gultekdi)', district: 'Pune', state: 'Maharashtra' },
  { commodity: 'Okra (Bhindi)', category: 'vegetables', variety: 'Arka Anamika / Hybrid', base: 42, bias: 0.07, primary_market: 'Surat APMC', district: 'Surat', state: 'Gujarat' },
  { commodity: 'Carrot', category: 'vegetables', variety: 'Pusa Rudhira / Red', base: 28, bias: -0.06, primary_market: 'Jaipur Muhana Mandi', district: 'Jaipur', state: 'Rajasthan' },
  { commodity: 'Capsicum', category: 'vegetables', variety: 'California Wonder (Green)', base: 52, bias: 0.06, primary_market: 'Bengaluru Binny Mill APMC', district: 'Bengaluru', state: 'Karnataka' },
  { commodity: 'Green Peas', category: 'vegetables', variety: 'Arkel / Matar', base: 46, bias: -0.08, primary_market: 'Jabalpur Mandi', district: 'Jabalpur', state: 'Madhya Pradesh' },
  { commodity: 'Bitter Gourd', category: 'vegetables', variety: 'Hirkani / Karela', base: 38, bias: 0.055, primary_market: 'Vashi APMC (Navi Mumbai)', district: 'Thane', state: 'Maharashtra' },
  { commodity: 'Bottle Gourd', category: 'vegetables', variety: 'Pusa Naveen / Lauki', base: 22, bias: 0.03, primary_market: 'Lucknow Dubagga Mandi', district: 'Lucknow', state: 'Uttar Pradesh' },
  { commodity: 'Garlic', category: 'spices', variety: 'Ooty / MP Desi', base: 135, bias: 0.075, primary_market: 'Mandsaur Krishi Mandi', district: 'Mandsaur', state: 'Madhya Pradesh' },
  { commodity: 'Ginger', category: 'spices', variety: 'Green Fresh Ginger (Maran)', base: 85, bias: 0.06, primary_market: 'Shimoga APMC', district: 'Shimoga', state: 'Karnataka' },
  { commodity: 'Lemon', category: 'spices', variety: 'Kagzi / Sai Sharbati', base: 72, bias: 0.05, primary_market: 'Gudur Lemon Market', district: 'Tirupati', state: 'Andhra Pradesh' },
  { commodity: 'Turmeric', category: 'spices', variety: 'Salem / Nizamabad Finger', base: 142, bias: 0.065, primary_market: 'Nizamabad Market Yard', district: 'Nizamabad', state: 'Telangana' },
  { commodity: 'Wheat', category: 'grains', variety: 'PBW 343 / Sharbati', base: 29.5, bias: 0.045, primary_market: 'Khanna Grain Market', district: 'Ludhiana', state: 'Punjab' },
  { commodity: 'Basmati Rice', category: 'grains', variety: 'Pusa 1121 Raw', base: 64, bias: 0.035, primary_market: 'Karnal Grain Mandi', district: 'Karnal', state: 'Haryana' },
  { commodity: 'Soybean', category: 'grains', variety: 'Yellow Soy JS 335', base: 46.5, bias: 0.03, primary_market: 'Latur APMC Mandi', district: 'Latur', state: 'Maharashtra' },
  { commodity: 'Banana', category: 'fruits', variety: 'Grand Naine (G9)', base: 24, bias: 0.04, primary_market: 'Jalgaon APMC', district: 'Jalgaon', state: 'Maharashtra' },
  { commodity: 'Pomegranate', category: 'fruits', variety: 'Bhagwa Export Grade', base: 115, bias: 0.07, primary_market: 'Solapur APMC', district: 'Solapur', state: 'Maharashtra' },
];

// Default fallback forecast generator for other commodities
export function getCommodityForecast(
  commodity: string,
  location?: string,
  stateFilter?: string
): PriceForecast {
  if (PRICE_FORECASTS_DATA[commodity]) {
    return enrichForecastWithRealtimeFields(PRICE_FORECASTS_DATA[commodity], location, stateFilter);
  }

  const catalogItem = ALL_CROP_CATALOG.find(
    (c) => c.commodity.toLowerCase() === commodity.toLowerCase()
  );
  const mandiItem = MANDI_PRICES_DATA.find(
    (m) => m.commodity.toLowerCase() === commodity.toLowerCase()
  );
  const base = mandiItem ? mandiItem.modal_price : catalogItem ? catalogItem.base : 40;
  const bias = catalogItem ? catalogItem.bias : 0.05;
  const trend: 'bullish' | 'bearish' | 'stable' =
    bias >= 0.02 ? 'bullish' : bias <= -0.02 ? 'bearish' : 'stable';

  const f7 = Math.round(base * (1 + bias * 0.55) * 10) / 10;
  const f15 = Math.round(base * (1 + bias) * 10) / 10;
  const f30 = Math.round(base * (1 + bias * 0.45) * 10) / 10;
  const f60 = Math.round(base * (1 - bias * 0.35) * 10) / 10;

  return enrichForecastWithRealtimeFields(
    {
      commodity,
      variety: mandiItem?.variety || catalogItem?.variety || 'Standard Quality',
      region: mandiItem?.state || catalogItem?.state || 'National Benchmark',
      primary_market: mandiItem?.market_name || catalogItem?.primary_market,
      district: mandiItem?.district || catalogItem?.district,
      state: mandiItem?.state || catalogItem?.state,
      current_price: base,
      forecast_7d: f7,
      forecast_15d: f15,
      forecast_30d: f30,
      forecast_60d: f60,
      confidence_score: 88,
      peak_window: bias < 0 ? 'Easing over next 10–20 days' : 'Next 10–18 days',
      expected_trend: trend,
      seasonal_drivers: [
        'Seasonal market demand matching current mandi arrivals',
        'Weather conditions in major producing districts influencing supply',
      ],
      farmer_advisory:
        bias < 0
          ? `Recommended Action: Dispatch ready lots promptly to lock in today's ₹${base}/kg rate before prices ease toward ₹${f15}/kg.`
          : `Recommended Action: Stagger harvests over the next 10–15 days to capture projected ₹${f15}/kg levels.`,
      buyer_advisory:
        'Procurement Strategy: Lock in supply contracts directly on FairFarm to bypass APMC middleman markups.',
      trend_points: [
        { day_offset: -14, date_label: '2 Wks Ago', predicted_price: Math.round(base * (1 - bias * 0.45) * 10) / 10, confidence_low: base * 0.88, confidence_high: base * 0.96 },
        { day_offset: -7, date_label: '1 Wk Ago', predicted_price: Math.round(base * (1 - bias * 0.25) * 10) / 10, confidence_low: base * 0.92, confidence_high: base * 1.00 },
        { day_offset: 0, date_label: 'Today', predicted_price: base, confidence_low: base * 0.98, confidence_high: base * 1.02 },
        { day_offset: 7, date_label: '+7 Days', predicted_price: f7, confidence_low: f7 * 0.95, confidence_high: f7 * 1.05 },
        { day_offset: 15, date_label: '+15 Days', predicted_price: f15, confidence_low: f15 * 0.94, confidence_high: f15 * 1.06 },
        { day_offset: 30, date_label: '+30 Days', predicted_price: f30, confidence_low: f30 * 0.93, confidence_high: f30 * 1.07 },
        { day_offset: 60, date_label: '+60 Days', predicted_price: f60, confidence_low: f60 * 0.92, confidence_high: f60 * 1.08 },
      ],
    },
    location,
    stateFilter
  );
}

export function getAllCropForecasts(stateFilter?: string): CropForecastSummary[] {
  return ALL_CROP_CATALOG.map((item) => {
    const fc = getCommodityForecast(item.commodity, undefined, stateFilter);
    return {
      commodity: fc.commodity,
      variety: fc.variety,
      category: item.category,
      current_price: fc.current_price,
      yesterday_price: fc.yesterday_price ?? fc.current_price,
      last_week_price: fc.last_week_price ?? fc.current_price,
      forecast_15d: fc.forecast_15d,
      change_percent_15d: fc.change_percent_15d ?? 0,
      direction: fc.direction ?? 'stable',
      primary_market: fc.primary_market || item.primary_market,
      district: fc.district || item.district,
      state: fc.state || item.state,
      location_label:
        fc.location_label || [item.primary_market, item.district, item.state].join(', '),
    };
  });
}

// Interactive AI Market Advisor Response Generator
export function generateMarketAdvisorResponse(
  prompt: string,
  context?: { commodity?: string; mandi?: string; role?: string }
): string {
  const p = prompt.toLowerCase();
  const targetCommodity = context?.commodity || 'Tomato';
  const forecast = getCommodityForecast(targetCommodity);

  if (p.includes('highest') || p.includes('where') || p.includes('best market') || p.includes('which mandi')) {
    const matching = MANDI_PRICES_DATA.filter(
      (m) => m.commodity.toLowerCase().includes(targetCommodity.toLowerCase())
    );
    if (matching.length > 0) {
      const top = [...matching].sort((a, b) => b.modal_price - a.modal_price)[0];
      return `For ${targetCommodity}, the highest current modal rate is at ${top.market_name} (${top.state}) at ₹${top.modal_price}/kg (ranging ₹${top.min_price} – ₹${top.max_price}/kg) with ${top.arrivals_quintal.toLocaleString('en-IN')} quintals daily arrival. Remember: When comparing with FairFarm direct sales, traditional mandis deduct 6-8% commission plus handling and in-transit wastage!`;
    }
  }

  if (/\b(sell|harvest|wait|hold|timing)\b/.test(p)) {
    return `Based on our AI prediction models for ${forecast.commodity} in ${forecast.region}, current price is ₹${forecast.current_price}/kg and projected to peak around ₹${forecast.forecast_15d}/kg during the ${forecast.peak_window}. ${forecast.farmer_advisory}`;
  }

  if (p.includes('future') || p.includes('forecast') || p.includes('next month') || p.includes('predict')) {
    return `AI Price Projection for ${forecast.commodity}: 7-Day: ₹${forecast.forecast_7d}/kg | 15-Day: ₹${forecast.forecast_15d}/kg | 30-Day: ₹${forecast.forecast_30d}/kg | 60-Day: ₹${forecast.forecast_60d}/kg. Confidence: ${forecast.confidence_score}%. Key driver: ${forecast.seasonal_drivers[0]}.`;
  }

  if (p.includes('buyer') || p.includes('buy') || p.includes('procure') || p.includes('order')) {
    return `For commercial buyers and retailers sourcing ${forecast.commodity}: ${forecast.buyer_advisory}`;
  }

  if (p.includes('fairfarm') || p.includes('middlemen') || p.includes('netprofit') || p.includes('commission')) {
    return `Open APMC mandis impose commission agents (arhatiyas) taking 6% to 8.5%, uncalibrated weighment deductions (1-2%), and transit damage (4-6%). With FairFarm, growers connect directly with buyers using automated NetProfit ranking and pooled shared transport, keeping up to 24% more earnings in the farmer's pocket!`;
  }

  return `Currently, ${forecast.commodity} is trading at ₹${forecast.current_price}/kg modal rate with an expected ${forecast.expected_trend} trend towards ₹${forecast.forecast_15d}/kg. Key seasonal factor: ${forecast.seasonal_drivers[0]}. Feel free to ask about specific mandis, harvest timing, or NetProfit comparisons!`;
}
