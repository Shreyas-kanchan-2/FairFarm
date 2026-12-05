import React from 'react';
import { Sprout, ShieldCheck, HeartHandshake, Truck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const Footer: React.FC = () => {
  const { t } = useLanguage();

  return (
    <footer className="w-full bg-forest-950 text-cream-200 border-t border-forest-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand & Statement */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-700 text-gold-300">
                <Sprout className="h-5 w-5" />
              </div>
              <span className="text-xl font-black tracking-tight text-white">FairFarm</span>
            </div>
            <p className="text-sm text-forest-200 leading-relaxed max-w-md">
              {t('footerMission')}
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-forest-300">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-gold-400" /> {t('transparentNet')}
              </span>
              <span className="flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-gold-400" /> {t('sharedFarmTransport')}
              </span>
              <span className="flex items-center gap-1.5">
                <HeartHandshake className="h-4 w-4 text-gold-400" /> {t('directRelationships')}
              </span>
            </div>
          </div>

          {/* Core Solutions */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-gold-400 mb-3">
              {t('platformFeatures')}
            </h4>
            <ul className="space-y-2 text-sm text-forest-200">
              <li>{t('netProfitMatch')}</li>
              <li>{t('sharedTransportTitle')}</li>
              <li>{t('voiceAssistant')}</li>
              <li>{t('step4Title')}</li>
              <li>{t('tenLanguages')}</li>
            </ul>
          </div>

        </div>

        <div className="mt-8 pt-8 border-t border-forest-900 flex flex-col sm:flex-row items-center justify-between text-xs text-forest-400 gap-4">
          <p>{t('footerCopyright')}</p>
          <p>{t('footerPricing')}</p>
        </div>
      </div>
    </footer>
  );
};
