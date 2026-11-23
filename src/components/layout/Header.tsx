import React, { useState } from 'react';
import { Globe, Heart, LogIn, LogOut, Menu, Search, ShieldCheck, ShoppingBag, User, UserCheck, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useGeppetto } from '../../store/GeppettoContext';
import { AppScreen, Language } from '../../types/schema';

interface NavLinkItem {
  screen: AppScreen;
  label: string;
  badge?: number;
}

export const Header: React.FC = () => {
  const { lang, setLang, t, translateRole } = useI18n();
  const {
    db,
    activeScreen,
    activeCustomer,
    activeStaff,
    setScreen,
    showToast,
    logout,
    favorites,
    favoritesOnly,
    setFavoritesOnly,
    setFavoritesDrawerOpen,
    catalogSearch,
    setCatalogSearch,
  } = useGeppetto();
  const [mobileOpen, setMobileOpen] = useState(false);

  const issuedCount = activeCustomer
    ? db.quotations.filter(
        (q) => q.customer_id === activeCustomer.customer_id && q.status === 'ISSUED'
      ).length
    : 0;
  const activeOrdersCount = activeCustomer
    ? db.orders.filter(
        (o) =>
          o.customer_id === activeCustomer.customer_id &&
          o.status !== 'DELIVERED' &&
          o.status !== 'CANCELLED'
      ).length
    : 0;

  const cartBadgeCount = activeCustomer ? issuedCount + activeOrdersCount : 0;

  let navLinks: NavLinkItem[] = [];
  if (activeStaff) {
    navLinks = [
      { screen: 'WORKSHOP_PANEL', label: t.nav.workshopPanel },
      { screen: 'CATALOG', label: t.nav.storefront },
    ];
  } else if (activeCustomer) {
    navLinks = [
      { screen: 'CATALOG', label: t.nav.catalog },
      { screen: 'CART', label: t.nav.cart, badge: cartBadgeCount },
    ];
  } else {
    navLinks = [
      { screen: 'CATALOG', label: t.nav.catalog },
      { screen: 'CART', label: t.nav.cart },
    ];
  }

  const handleNav = (screen: AppScreen) => {
    setScreen(screen);
    setMobileOpen(false);
  };

  const handleLanguageChange = (next: Language) => {
    if (next === lang) return;
    setLang(next);
    showToast(
      next === 'tr' ? 'Dil Türkçe olarak değiştirildi.' : 'Language switched to English.',
      'info'
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeScreen !== 'CATALOG') {
      setScreen('CATALOG');
    }
  };

  const handleFavoritesClick = () => {
    setFavoritesDrawerOpen(true);
  };

  const scrollToSection = (id: string) => {
    if (activeScreen !== 'CATALOG') {
      setScreen('CATALOG');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const quickNavItems = activeStaff
    ? [
        { key: 'WORKSHOP_PANEL', label: t.nav.workshopPanel, onClick: () => handleNav('WORKSHOP_PANEL') },
        { key: 'CATALOG', label: t.nav.storefront, onClick: () => handleNav('CATALOG') },
      ]
    : [
        {
          key: 'ALL_PRODUCTS',
          label: lang === 'tr' ? 'Tüm Ürünler' : 'All Products',
          onClick: () => {
            setFavoritesOnly(false);
            setCatalogSearch('');
            scrollToSection('urunler');
          },
        },
        {
          key: 'CATEGORIES',
          label: lang === 'tr' ? 'Kategoriler' : 'Categories',
          onClick: () => {
            setFavoritesOnly(false);
            scrollToSection('kategoriler');
          },
        },
        {
          key: 'NEW_ARRIVALS',
          label: lang === 'tr' ? 'Yeni Gelenler' : 'New Arrivals',
          onClick: () => {
            setFavoritesOnly(false);
            scrollToSection('urunler');
          },
        },
        {
          key: 'HOW_IT_WORKS',
          label: lang === 'tr' ? 'Nasıl Çalışır?' : 'How It Works?',
          onClick: () => {
            scrollToSection('nasil-calisir');
          },
        },
      ];

  return (
    <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-md border-b border-cream-dark/80 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-3">
          {/* Left: Brand */}
          <button
            type="button"
            onClick={() => handleNav(navLinks[0]?.screen ?? 'CATALOG')}
            className="flex flex-col leading-none group text-left shrink-0"
          >
            <span className="text-xl sm:text-3xl font-extrabold tracking-tight text-olive group-hover:text-olive-hover transition-colors">
              {t.brand.name}
            </span>
            <span className="hidden sm:block text-[10px] sm:text-[11px] font-medium tracking-wider text-ink-muted mt-0.5">
              {t.brand.tagline}
            </span>
          </button>

          {/* Center-Left: Clean Text Navigation (MODU-inspired, shrink-0 so it never overlaps) */}
          <nav aria-label="Primary" className="hidden xl:flex items-center gap-5 text-sm font-medium text-ink shrink-0">
            {quickNavItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className="hover:text-olive transition-colors py-2 whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Center-Right: Search Pill + Language + Favorites + Sign In + Cart */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Search Pill */}
            <form
              onSubmit={handleSearchSubmit}
              className="relative hidden md:block w-44 lg:w-52 shrink-0"
            >
              <input
                type="search"
                value={catalogSearch}
                onChange={(e) => {
                  setCatalogSearch(e.target.value);
                  if (activeScreen !== 'CATALOG') {
                    setScreen('CATALOG');
                  }
                }}
                placeholder={lang === 'tr' ? 'Ara... (Masa, dolap)' : 'Search... (Table, cabinet)'}
                aria-label={lang === 'tr' ? 'Ürün ara' : 'Search products'}
                className="w-full bg-cream/80 hover:bg-cream focus:bg-white border border-cream-dark focus:border-olive rounded-full pl-9 pr-3.5 py-2 text-xs sm:text-sm text-ink placeholder-ink-muted/70 outline-none transition-all"
              />
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            </form>
            {/* 1. TR / EN Language Switcher (shown in mobile drawer on < sm) */}
            <div
              role="group"
              aria-label={t.language.switchAria}
              className="hidden sm:inline-flex items-center bg-[#f4f1ea] border border-[#e6e1d6] rounded-full p-0.5"
            >
              <Globe className="w-3.5 h-3.5 text-ink-muted ml-2 mr-1 hidden sm:inline" aria-hidden="true" />
              <button
                type="button"
                aria-pressed={lang === 'tr'}
                onClick={() => handleLanguageChange('tr')}
                className={`px-2 py-1 rounded-full text-[11px] font-bold transition-colors ${
                  lang === 'tr'
                    ? 'bg-olive text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.language.trShort}
              </button>
              <button
                type="button"
                aria-pressed={lang === 'en'}
                onClick={() => handleLanguageChange('en')}
                className={`px-2 py-1 rounded-full text-[11px] font-bold transition-colors ${
                  lang === 'en'
                    ? 'bg-olive text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.language.enShort}
              </button>
            </div>

            {/* 2. Favorites Heart */}
            {!activeStaff && (
              <button
                type="button"
                onClick={handleFavoritesClick}
                aria-pressed={favoritesOnly}
                title={lang === 'tr' ? 'Favorilerim' : 'My Favorites'}
                aria-label={lang === 'tr' ? 'Favorilerim' : 'My Favorites'}
                className={`relative p-2 rounded-full transition-colors ${
                  favoritesOnly
                    ? 'text-olive bg-olive-light'
                    : 'text-ink hover:bg-[#f4f1ea]'
                }`}
              >
                <Heart
                  className={`w-5 h-5 ${favoritesOnly || favorites.length > 0 ? 'fill-olive text-olive' : ''}`}
                  aria-hidden="true"
                />
                {favorites.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-olive text-white text-[10px] font-bold min-w-[16px] h-4 px-1 rounded-full inline-flex items-center justify-center">
                    {favorites.length}
                  </span>
                )}
              </button>
            )}

            {/* 3. Sign In / Customer Account / Staff Badge */}
            {activeCustomer && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleNav('AUTH_PROFILE')}
                  aria-current={activeScreen === 'AUTH_PROFILE' ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full transition-colors text-xs font-semibold border ${
                    activeScreen === 'AUTH_PROFILE'
                      ? 'bg-olive-light text-olive border-olive/35 shadow-xs'
                      : 'bg-[#f4f1ea] hover:bg-cream-dark/70 text-ink border-[#e6e1d6]'
                  }`}
                  title={t.nav.account}
                >
                  <UserCheck className="w-4 h-4 text-olive shrink-0" aria-hidden="true" />
                  <span className="max-w-[100px] truncate hidden sm:inline">{activeCustomer.full_name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title={t.nav.signOut}
                  aria-label={t.nav.signOut}
                  className="p-2 rounded-full bg-[#f4f1ea] hover:bg-cream-dark text-ink transition-colors border border-[#e6e1d6]"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {activeStaff && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleNav('WORKSHOP_PANEL')}
                  className="hidden sm:inline-flex items-center gap-2 bg-olive-light hover:bg-olive/15 text-olive px-3.5 py-2 rounded-full transition-colors text-xs font-bold border border-olive/30"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="max-w-[150px] truncate">{translateRole(activeStaff.role)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#f4f1ea] hover:bg-cream-dark text-ink text-xs font-semibold transition-colors border border-[#e6e1d6]"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">{t.nav.exitStaffMode}</span>
                </button>
              </div>
            )}

            {!activeCustomer && !activeStaff && (
              <button
                type="button"
                onClick={() => handleNav('AUTH_PROFILE')}
                aria-label={t.nav.signIn}
                className="inline-flex items-center gap-1.5 bg-olive hover:bg-olive-hover text-white px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full transition-colors text-xs sm:text-sm font-semibold shadow-xs"
              >
                <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                <span>{t.nav.signIn}</span>
              </button>
            )}

            {/* 4. Cart Pill (Far Right - 1st photo style) */}
            {!activeStaff && (
              <button
                type="button"
                onClick={() => handleNav('CART')}
                aria-current={activeScreen === 'CART' ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
                  activeScreen === 'CART'
                    ? 'bg-olive-light text-olive border border-olive/30'
                    : 'bg-[#efece6] hover:bg-[#e5e0d5] text-ink border border-[#e6e1d6]'
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-olive shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t.nav.cart}</span>
                <span className="bg-olive text-white text-[11px] font-bold min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center">
                  {cartBadgeCount}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? t.nav.menuClose : t.nav.menuOpen}
              className="xl:hidden p-2 rounded-full hover:bg-cream text-ink transition-colors"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Nav Drawer (matches xl:hidden hamburger) */}
        {mobileOpen && (
          <nav
            aria-label="Mobile Primary"
            className="xl:hidden pb-4 pt-3 border-t border-cream-dark/60 flex flex-col gap-2"
          >
            {/* Mobile Search */}
            <form
              onSubmit={(e) => {
                handleSearchSubmit(e);
                setMobileOpen(false);
              }}
              className="relative md:hidden mb-1"
            >
              <input
                type="search"
                value={catalogSearch}
                onChange={(e) => {
                  setCatalogSearch(e.target.value);
                  if (activeScreen !== 'CATALOG') {
                    setScreen('CATALOG');
                  }
                }}
                placeholder={lang === 'tr' ? 'Ara... (Masa, dolap)' : 'Search... (Table, cabinet)'}
                aria-label={lang === 'tr' ? 'Ürün ara' : 'Search products'}
                className="w-full bg-cream/80 focus:bg-white border border-cream-dark focus:border-olive rounded-full pl-9 pr-4 py-2 text-sm text-ink placeholder-ink-muted/70 outline-none transition-all"
              />
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            </form>

            {quickNavItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-ink hover:bg-cream flex items-center justify-between transition-colors"
              >
                <span>{item.label}</span>
              </button>
            ))}

            {/* Mobile Language Switcher (< sm) */}
            <div className="sm:hidden flex items-center justify-between px-3.5 py-2 bg-cream/60 rounded-xl mt-1">
              <span className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'tr' ? 'Dil' : 'Language'}
              </span>
              <div className="inline-flex items-center bg-white border border-cream-dark rounded-full p-0.5">
                <button
                  type="button"
                  onClick={() => handleLanguageChange('tr')}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                    lang === 'tr' ? 'bg-olive text-white' : 'text-ink-muted'
                  }`}
                >
                  {t.language.trShort}
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('en')}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                    lang === 'en' ? 'bg-olive text-white' : 'text-ink-muted'
                  }`}
                >
                  {t.language.enShort}
                </button>
              </div>
            </div>

            {activeStaff && (
              <button
                type="button"
                onClick={() => handleNav('WORKSHOP_PANEL')}
                className="sm:hidden w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-olive bg-olive-light flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>{translateRole(activeStaff.role)}</span>
              </button>
            )}
          </nav>
        )}
      </div>
    </header>
  );
};
