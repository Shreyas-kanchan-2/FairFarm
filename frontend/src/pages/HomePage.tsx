import React from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Truck,
  Languages,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  ShoppingBag,
  Store,
  Hotel,
  Building2,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export const HomePage: React.FC = () => {
  const { user, role, quickLogin } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-forest-900 via-forest-900 to-forest-800 text-cream-50 pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Mission Statement & Direct CTAs */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight text-white">
                {t('heroTitle')}{' '}
                <span className="text-gold-400 underline decoration-forest-500 underline-offset-8">
                  {t('heroHighlight')}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-cream-200 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                {t('heroBody')}
              </p>

              {/* CTAs */}
              <div className="flex flex-wrap gap-3 justify-center lg:justify-start pt-2">
                <Link
                  to="/marketplace"
                  className="inline-flex items-center gap-2 rounded-xl bg-gold-500 px-6 py-3.5 text-sm font-bold text-forest-950 shadow-md hover:bg-gold-400 transition transform active:scale-95"
                >
                  <ShoppingBag className="h-4 w-4" /> {t('exploreMarketplace')}
                </Link>

                {role === 'farmer' ? (
                  <Link
                    to="/farmer/listings/new"
                    className="inline-flex items-center gap-2 rounded-xl bg-forest-700 px-6 py-3.5 text-sm font-bold text-cream-50 border border-forest-600 hover:bg-forest-600 transition"
                  >
                    + {t('listYourHarvest')}
                  </Link>
                ) : (
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-forest-800 px-6 py-3.5 text-sm font-bold text-cream-50 border border-forest-700 hover:bg-forest-700 transition"
                  >
                    {t('joinBuyerOrFarmer')} <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>

              {/* Live Role Switch Bar for Evaluators */}
              <div className="pt-4 border-t border-forest-800/80 max-w-lg mx-auto lg:mx-0">
                <p className="text-xs text-forest-300 font-medium mb-2">
                  {t('evalPrompt')}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => quickLogin('farmer')}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      role === 'farmer'
                        ? 'bg-forest-600 text-white border border-forest-400'
                        : 'bg-forest-950/60 text-forest-200 hover:bg-forest-800'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5 text-gold-400" />
                    {t('demoFarmerName')}
                  </button>
                  <button
                    onClick={() => quickLogin('buyer')}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      role === 'buyer'
                        ? 'bg-forest-600 text-white border border-forest-400'
                        : 'bg-forest-950/60 text-forest-200 hover:bg-forest-800'
                    }`}
                  >
                    <Store className="h-3.5 w-3.5 text-gold-400" />
                    {t('demoBuyerName')}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: NetProfit Feature Illustration Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-cream-50 p-6 shadow-xl border border-cream-200 text-forest-950">
                <div className="flex items-center justify-between border-b border-cream-200 pb-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-forest-700" />
                    <span className="font-bold text-sm text-forest-950">
                      {t('whyGrossDeceiving')}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold bg-forest-100 text-forest-800 px-2 py-0.5 rounded-sm">
                    {t('pillarNetTitle')}
                  </span>
                </div>

                <p className="text-xs text-forest-700 mt-3 leading-relaxed">
                  {t('whyGrossBody')}
                </p>

                {/* Side-by-side comparison simulation */}
                <div className="mt-4 space-y-3">
                  {/* Offer A (Nominally higher, but poor net) */}
                  <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-rose-900">{t('buyerA')}</span>
                      <span className="font-bold text-rose-950">{t('nominal38')}</span>
                    </div>
                    <div className="mt-2 text-[11px] text-rose-800 space-y-0.5">
                      <p>{t('gross500a')}</p>
                      <p>{t('transport2800')}</p>
                      <p>{t('damage7')}</p>
                      <p className="pt-1 font-bold text-xs text-rose-900 border-t border-rose-200">
                        {t('netA')}
                      </p>
                    </div>
                  </div>

                  {/* Offer B (Nominally lower, but highest net!) */}
                  <div className="rounded-xl border border-forest-500 bg-forest-50 p-3 ring-1 ring-forest-500">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-forest-900 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-forest-700" /> {t('buyerB')}
                      </span>
                      <span className="font-bold text-forest-950">{t('nominal34')}</span>
                    </div>
                    <div className="mt-2 text-[11px] text-forest-800 space-y-0.5">
                      <p>{t('gross500b')}</p>
                      <p className="font-semibold text-forest-700">{t('pickupZero')}</p>
                      <p>{t('loss15')}</p>
                      <p className="pt-1 font-bold text-xs text-forest-900 border-t border-forest-200">
                        {t('netB')}
                      </p>
                    </div>
                    <div className="mt-2 text-[10px] bg-forest-700 text-cream-50 font-bold px-2 py-0.5 rounded-sm inline-block">
                      {t('rank1Engine')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Target Buyer Ecosystem */}
      <section className="py-12 bg-cream-100 border-b border-cream-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-bold uppercase tracking-wider text-forest-700 mb-6">
            {t('ecosystemTitle')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
            <div className="flex flex-col items-center p-4 rounded-xl bg-white border border-cream-200 shadow-xs">
              <Store className="h-6 w-6 text-forest-700 mb-2" />
              <span className="font-bold text-sm text-forest-950">{t('localRetailers')}</span>
              <span className="text-xs text-forest-600">{t('freshGroceries')}</span>
            </div>
            <div className="flex flex-col items-center p-4 rounded-xl bg-white border border-cream-200 shadow-xs">
              <Hotel className="h-6 w-6 text-forest-700 mb-2" />
              <span className="font-bold text-sm text-forest-950">{t('hotelsRestaurants')}</span>
              <span className="text-xs text-forest-600">{t('directKitchen')}</span>
            </div>
            <div className="flex flex-col items-center p-4 rounded-xl bg-white border border-cream-200 shadow-xs">
              <Building2 className="h-6 w-6 text-forest-700 mb-2" />
              <span className="font-bold text-sm text-forest-950">{t('wholesalersMandis')}</span>
              <span className="text-xs text-forest-600">{t('bulkProduce')}</span>
            </div>
            <div className="flex flex-col items-center p-4 rounded-xl bg-white border border-cream-200 shadow-xs">
              <Truck className="h-6 w-6 text-forest-700 mb-2" />
              <span className="font-bold text-sm text-forest-950">{t('sharedLogistics')}</span>
              <span className="text-xs text-forest-600">{t('groupPooling')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Core Innovation Pillars */}
      <section className="py-16 bg-cream-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-2xl sm:text-4xl font-black text-forest-950 tracking-tight">
              {t('designedFor')}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-forest-700">
              {t('designedBody')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Pillar 1: NetProfit Match */}
            <div className="rounded-2xl bg-white p-7 border border-cream-200 shadow-xs hover:border-forest-400 transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-forest-100 text-forest-800 mb-5">
                <TrendingUp className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-forest-950">{t('pillarNetTitle')}</h3>
              <p className="mt-2 text-sm text-forest-700 leading-relaxed">
                {t('pillarNetBody')}
              </p>
            </div>

            {/* Pillar 2: Shared Transport */}
            <div className="rounded-2xl bg-white p-7 border border-cream-200 shadow-xs hover:border-forest-400 transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-900 mb-5">
                <Truck className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-forest-950">{t('pillarTransportTitle')}</h3>
              <p className="mt-2 text-sm text-forest-700 leading-relaxed">
                {t('pillarTransportBody')}
              </p>
            </div>

            {/* Pillar 3: Language Access */}
            <div className="rounded-2xl bg-white p-7 border border-cream-200 shadow-xs hover:border-forest-400 transition">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-900 mb-5">
                <Languages className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-forest-950">{t('tenLanguages')}</h3>
              <p className="mt-2 text-sm text-forest-700 leading-relaxed">
                English, Hindi, Kannada, Tamil, Telugu, Malayalam, Gujarati, Bengali, Marathi, and Punjabi.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* Acceptance Test Flow Walkthrough */}
      <section className="py-16 bg-white border-t border-cream-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold text-forest-700 uppercase tracking-wider">
              {t('verificationFlow')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-forest-950 tracking-tight mt-1">
              {t('lifecycleTitle')}
            </h2>
            <p className="mt-2 text-sm text-forest-700">
              {t('lifecycleBody')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 relative">
            <div className="rounded-xl bg-cream-50 p-5 border border-cream-200">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-700 text-white text-xs font-bold mb-3">
                1
              </span>
              <h4 className="font-bold text-forest-950 text-sm">{t('step1Title')}</h4>
              <p className="text-xs text-forest-700 mt-1">
                {t('step1Body')}
              </p>
            </div>

            <div className="rounded-xl bg-cream-50 p-5 border border-cream-200">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-700 text-white text-xs font-bold mb-3">
                2
              </span>
              <h4 className="font-bold text-forest-950 text-sm">{t('step2Title')}</h4>
              <p className="text-xs text-forest-700 mt-1">
                {t('step2Body')}
              </p>
            </div>

            <div className="rounded-xl bg-cream-50 p-5 border border-cream-200">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-700 text-white text-xs font-bold mb-3">
                3
              </span>
              <h4 className="font-bold text-forest-950 text-sm">{t('step3Title')}</h4>
              <p className="text-xs text-forest-700 mt-1">
                {t('step3Body')}
              </p>
            </div>

            <div className="rounded-xl bg-cream-50 p-5 border border-cream-200">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-700 text-white text-xs font-bold mb-3">
                4
              </span>
              <h4 className="font-bold text-forest-950 text-sm">{t('step4Title')}</h4>
              <p className="text-xs text-forest-700 mt-1">
                {t('step4Body')}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
