import React from 'react';
import { Globe, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useGeppetto } from '../../store/GeppettoContext';
import { Language } from '../../types/schema';

export const Footer: React.FC = () => {
  const { lang, setLang, t } = useI18n();
  const { setScreen, setStaffLoginModalOpen, showToast } = useGeppetto();

  const handleLanguageChange = (next: Language) => {
    if (next === lang) return;
    setLang(next);
    showToast(
      next === 'tr' ? 'Dil Türkçe olarak değiştirildi.' : 'Language switched to English.',
      'info'
    );
  };

  return (
    <footer className="bg-[#252721] text-white/80 pt-14 pb-8 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          <div>
            <div className="flex flex-col leading-none">
              <span className="text-2xl font-extrabold tracking-tight text-white">
                {t.brand.name}
              </span>
              <span className="text-[11px] tracking-wider text-white/60 mt-1">
                {t.brand.tagline}
              </span>
            </div>
            <p className="text-sm text-white/65 mt-4 leading-relaxed">{t.footer.desc}</p>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-4">{t.footer.customerHeading}</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => setScreen('CATALOG')}
                  className="hover:text-white transition-colors"
                >
                  {t.nav.catalog}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setScreen('CART')}
                  className="hover:text-white transition-colors"
                >
                  {t.nav.cart}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setScreen('AUTH_PROFILE')}
                  className="hover:text-white transition-colors"
                >
                  {t.nav.account}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-4">{t.footer.workshopHeading}</h3>
            <ul className="space-y-2.5 text-sm text-white/70">
              <li>
                <button
                  type="button"
                  onClick={() => setStaffLoginModalOpen(true)}
                  className="inline-flex items-center gap-1.5 text-wood-oak hover:text-white font-semibold transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  {lang === 'tr' ? 'Atölye Personel Girişi' : 'Staff Login'}
                </button>
              </li>
              <li className="text-xs text-white/60">{t.footer.policyQuote}</li>
              <li className="text-xs text-white/60">{t.footer.policyDeposit}</li>
              <li className="text-xs text-white/60">{t.footer.policyQc}</li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <Globe className="w-4 h-4 text-wood-oak" aria-hidden="true" />
              {t.footer.languageHeading}
            </h3>
            <p className="text-xs text-white/65 mb-4 leading-relaxed">{t.footer.languageDesc}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={lang === 'tr'}
                onClick={() => handleLanguageChange('tr')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors border ${
                  lang === 'tr'
                    ? 'bg-olive text-white border-olive'
                    : 'bg-white/10 text-white/80 border-white/15 hover:bg-white/20'
                }`}
              >
                {t.language.turkish}
              </button>
              <button
                type="button"
                aria-pressed={lang === 'en'}
                onClick={() => handleLanguageChange('en')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors border ${
                  lang === 'en'
                    ? 'bg-olive text-white border-olive'
                    : 'bg-white/10 text-white/80 border-white/15 hover:bg-white/20'
                }`}
              >
                {t.language.english}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/50">
          <p>{t.footer.copyright}</p>
          <p>{t.footer.tagline}</p>
        </div>
      </div>
    </footer>
  );
};
