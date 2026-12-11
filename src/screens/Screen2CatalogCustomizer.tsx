import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Heart, LogIn, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { CategorySvg } from '../components/furniture/CategorySvg';
import { FurnitureSvg } from '../components/furniture/FurnitureSvg';
import { HeroBanner } from '../components/layout/HeroBanner';
import { ModalDialog } from '../components/ui/ModalDialog';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import {
  CustomizationOption,
  OPTION_GROUPS,
  OptionGroup,
  Product,
  ProductCategory,
} from '../types/schema';
import {
  calculateQuotationPricing,
  MAX_PRODUCTION_CANCEL_OPTIONS,
} from '../utils/businessRules';
import { formatCurrency, formatExtraCost } from '../utils/format';

const CATEGORY_LIST: ProductCategory[] = [
  'Living Room',
  'Study Room',
  'Bedroom',
  'Dining Room',
];

export const Screen2CatalogCustomizer: React.FC = () => {
  const {
    lang,
    t,
    translateProduct,
    translateOption,
    translateCategory,
    translateCategorySubtitle,
    translateOptionGroup,
  } = useI18n();

  const {
    db,
    activeCustomer,
    activeStaff,
    pendingProductId,
    setPendingProductId,
    requestQuotation,
    setScreen,
    favorites,
    toggleFavorite,
    favoritesOnly,
    catalogSearch,
  } = useGeppetto();

  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ProductCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyNew, setOnlyNew] = useState(false);

  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(null);
  const [modalMode, setModalMode] = useState<'OVERVIEW' | 'CUSTOMIZE'>('OVERVIEW');
  const [selectedOptionIds, setSelectedOptionIds] = useState<Set<number>>(new Set());
  const [lastCreatedQuoteId, setLastCreatedQuoteId] = useState<number | null>(null);
  const [submittingQuote, setSubmittingQuote] = useState(false);

  const catalogRef = useRef<HTMLElement>(null);
  const howItWorksRef = useRef<HTMLElement>(null);

  const openCustomizer = (product: Product) => {
    const optsForProduct = db.customizationOptions.filter(
      (o) => o.product_id === product.product_id
    );
    const initialSet = new Set<number>();
    (['MATERIAL', 'COLOR', 'FINISH'] as const).forEach((grp) => {
      const standard = optsForProduct.find(
        (o) => o.option_group === grp && o.extra_cost === 0
      );
      if (standard) initialSet.add(standard.option_id);
    });

    setCustomizingProduct(product);
    setModalMode('OVERVIEW');
    setSelectedOptionIds(initialSet);
    setLastCreatedQuoteId(null);
  };

  useEffect(() => {
    if (pendingProductId !== null && activeCustomer) {
      const target = db.products.find((p) => p.product_id === pendingProductId);
      if (target) {
        openCustomizer(target);
      }
      setPendingProductId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingProductId, activeCustomer, db.products]);

  const filteredProducts = useMemo(() => {
    const q = (catalogSearch || searchQuery).trim().toLowerCase();
    return db.products.filter((p) => {
      const catOk = selectedCategory === 'ALL' || p.category === selectedCategory;
      const newOk = !onlyNew || Boolean(p.isNew);
      const favOk = !favoritesOnly || favorites.includes(p.product_id);
      if (!catOk || !newOk || !favOk) return false;
      if (!q) return true;
      const trProd = translateProduct(p);
      const trCat = translateCategory(p.category);
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        trProd.name.toLowerCase().includes(q) ||
        trProd.description.toLowerCase().includes(q) ||
        trCat.toLowerCase().includes(q)
      );
    });
  }, [
    catalogSearch,
    db.products,
    favorites,
    favoritesOnly,
    onlyNew,
    searchQuery,
    selectedCategory,
    translateCategory,
    translateProduct,
  ]);

  const productOptions = useMemo(() => {
    if (!customizingProduct) return [];
    return db.customizationOptions.filter(
      (opt) => opt.product_id === customizingProduct.product_id
    );
  }, [customizingProduct, db.customizationOptions]);

  const optionsByGroup = useMemo(() => {
    const grouped: Record<OptionGroup, CustomizationOption[]> = {
      MATERIAL: [],
      COLOR: [],
      FINISH: [],
      OTHER: [],
    };
    for (const opt of productOptions) {
      grouped[opt.option_group].push(opt);
    }
    return grouped;
  }, [productOptions]);

  const selectedOptionsList = useMemo(
    () => productOptions.filter((opt) => selectedOptionIds.has(opt.option_id)),
    [productOptions, selectedOptionIds]
  );

  const livePricing = useMemo(() => {
    if (!customizingProduct) return null;
    return calculateQuotationPricing(
      customizingProduct.base_price,
      selectedOptionsList,
      customizingProduct.default_delivery_fee
    );
  }, [customizingProduct, selectedOptionsList]);

  const toggleOption = (option: CustomizationOption) => {
    setSelectedOptionIds((prev) => {
      const next = new Set(prev);
      if (option.option_group === 'OTHER') {
        if (next.has(option.option_id)) next.delete(option.option_id);
        else next.add(option.option_id);
      } else {
        const wasSelected = next.has(option.option_id);
        productOptions
          .filter((o) => o.option_group === option.option_group)
          .forEach((o) => next.delete(o.option_id));
        if (!wasSelected) next.add(option.option_id);
      }
      return next;
    });
  };

  const handleRequestQuotation = async () => {
    if (!customizingProduct) return;
    if (modalMode === 'OVERVIEW' && productOptions.length > 0 && selectedOptionIds.size === 0) {
      setModalMode('CUSTOMIZE');
      return;
    }
    setSubmittingQuote(true);
    const res = await requestQuotation({
      productId: customizingProduct.product_id,
      optionIds: Array.from(selectedOptionIds),
    });
    setSubmittingQuote(false);
    if (res.ok && res.id) {
      setLastCreatedQuoteId(res.id);
    }
  };

  const resetFilters = () => {
    setSelectedCategory('ALL');
    setSearchQuery('');
    setOnlyNew(false);
  };

  const localizedCustomizingProduct = customizingProduct
    ? translateProduct(customizingProduct)
    : null;

  return (
    <div>
      <HeroBanner
        onExploreCatalog={() => catalogRef.current?.scrollIntoView({ behavior: 'smooth' })}
        onJumpHowItWorks={() => howItWorksRef.current?.scrollIntoView({ behavior: 'smooth' })}
      />

      {/* Popular Categories */}
      <section id="kategoriler" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
              {t.catalog.browseTitle}
            </h2>
            <p className="text-sm text-ink-muted mt-1">{t.catalog.browseSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="self-start sm:self-auto text-sm font-semibold px-4 py-2 rounded-full border border-cream-dark bg-white text-olive hover:bg-olive hover:text-white hover:border-olive transition-all"
          >
            {t.catalog.allCategories}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {CATEGORY_LIST.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setOnlyNew(false);
                }}
                className={`group relative rounded-2xl overflow-hidden text-left bg-cream border-2 transition-all duration-300 shadow-card hover:shadow-soft hover:-translate-y-1 ${
                  isActive
                    ? 'border-olive ring-4 ring-olive/15'
                    : 'border-transparent hover:border-cream-dark'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-cream">
                  <div className="w-full h-full transition-transform duration-500 group-hover:scale-105">
                    <CategorySvg category={cat} />
                  </div>
                </div>
                <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/55 via-black/25 to-transparent p-3.5 sm:p-4">
                  <span className="block text-white font-bold text-sm sm:text-base drop-shadow-sm">
                    {translateCategory(cat)}
                  </span>
                  <span className="block text-white/85 text-[11px] sm:text-xs">
                    {translateCategorySubtitle(cat)}
                  </span>
                </div>
                {isActive && (
                  <span className="absolute bottom-3 right-3 bg-olive text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow">
                    {t.catalog.selected}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Product Catalog Grid */}
      <section id="urunler" ref={catalogRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-olive">
              {t.catalog.eyebrow}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight mt-0.5">
              {t.catalog.heading}
            </h2>
            <p className="text-sm text-ink-muted mt-1">{t.catalog.subheading}</p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <search>
              <form onSubmit={(e) => e.preventDefault()} className="relative w-full sm:w-64">
                <label htmlFor="catalog-search" className="visually-hidden">
                  {t.catalog.searchLabel}
                </label>
                <input
                  id="catalog-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.catalog.searchPlaceholder}
                  className="w-full bg-cream/90 hover:bg-cream focus:bg-white border border-cream-dark focus:border-olive rounded-full pl-10 pr-4 py-2 text-sm text-ink placeholder-ink-muted/70 outline-none transition-all"
                />
                <Search
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </form>
            </search>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {(['ALL', ...CATEGORY_LIST] as const).map((tab) => {
                const active = selectedCategory === tab && !onlyNew;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(tab);
                      setOnlyNew(false);
                    }}
                    className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                      active
                        ? 'bg-olive text-white shadow-xs'
                        : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
                    }`}
                  >
                    {tab === 'ALL' ? t.catalog.allTab : translateCategory(tab)}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setOnlyNew((v) => !v)}
                className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all inline-flex items-center gap-1 ${
                  onlyNew
                    ? 'bg-wood-warm text-white shadow-xs'
                    : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
                }`}
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                {t.catalog.newTab}
              </button>
            </div>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="text-center py-16 bg-cream/60 rounded-3xl border border-cream-dark/70">
            <h3 className="text-lg font-bold text-ink">{t.catalog.emptyTitle}</h3>
            <p className="text-sm text-ink-muted mt-1">{t.catalog.emptySubtitle}</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 bg-olive hover:bg-olive-hover text-white text-sm font-semibold px-6 py-2.5 rounded-full transition-colors"
            >
              {t.catalog.emptyCta}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7">
            {filteredProducts.map((product) => {
              const displayProduct = translateProduct(product);
              const opts = db.customizationOptions.filter(
                (o) => o.product_id === product.product_id
              );
              const swatches = opts.filter((o) => o.swatchBg).slice(0, 5);

              return (
                <article
                  key={product.product_id}
                  onClick={() => openCustomizer(product)}
                  className="group cursor-pointer bg-white rounded-2xl sm:rounded-3xl border border-cream-dark/70 shadow-card hover:shadow-soft hover:border-olive/35 transition-all duration-300 flex flex-col overflow-hidden hover:-translate-y-1"
                >
                  <div className="relative bg-gradient-to-b from-cream/55 to-cream p-3 sm:p-5 pt-8 sm:pt-11 aspect-[4/3] flex items-center justify-center overflow-hidden">
                    <span className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-3.5 z-10 bg-olive/90 backdrop-blur-sm text-white text-[10px] sm:text-[11px] font-semibold px-2 sm:px-3 py-0.5 sm:py-1 rounded-full shadow-sm">
                      {displayProduct.badge}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(product.product_id);
                      }}
                      aria-label={lang === 'tr' ? 'Favorilere ekle/çıkar' : 'Toggle favorite'}
                      className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3.5 z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/95 hover:bg-white border border-cream-dark shadow-xs flex items-center justify-center transition-transform hover:scale-110"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                          favorites.includes(product.product_id)
                            ? 'fill-olive text-olive'
                            : 'text-ink-muted'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <div className="w-full h-full flex items-center justify-center transition-transform duration-500 group-hover:scale-105">
                      <FurnitureSvg svgType={product.svgType} name={displayProduct.name} />
                    </div>
                  </div>

                  <div className="p-3.5 sm:p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-ink-muted truncate">
                          {translateCategory(product.category)}
                        </span>
                        <div
                          className="flex items-center -space-x-1 shrink-0"
                          title={`${opts.length} ${t.catalog.optionsCount}`}
                        >
                          {swatches.map((s) => (
                            <span
                              key={s.option_id}
                              className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border border-white shadow-xs"
                              style={{ background: s.swatchBg }}
                            />
                          ))}
                        </div>
                      </div>
                      <h3 className="text-sm sm:text-lg font-bold text-ink group-hover:text-olive transition-colors line-clamp-1 sm:line-clamp-2">
                        {displayProduct.name}
                      </h3>
                      <p className="text-xs text-ink-muted mt-1 line-clamp-2 hidden sm:block">
                        {displayProduct.description}
                      </p>
                      <p className="text-xs sm:text-sm text-ink-muted mt-1 sm:mt-2.5">
                        <span className="hidden sm:inline">{t.catalog.basePrice} </span>
                        <span className="font-extrabold text-ink text-xs sm:text-base">
                          {formatCurrency(product.base_price, lang)}
                        </span>
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 sm:mt-4 sm:pt-3 border-t border-cream flex items-center justify-between gap-2">
                      <span className="text-[11px] sm:text-xs text-ink-muted font-medium">
                        {opts.length} {t.catalog.optionsCount}
                      </span>
                      <span className="text-[11px] sm:text-xs font-semibold text-olive">
                        {lang === 'tr' ? 'İncele →' : 'View →'}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* How It Works Band */}
      <section id="nasil-calisir" ref={howItWorksRef} className="bg-cream border-y border-cream-dark/80 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-olive">
              {t.howItWorks.eyebrow}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink mt-1.5">
              {t.howItWorks.title}
            </h2>
            <p className="text-sm text-ink-muted mt-2">{t.howItWorks.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            <div className="bg-white/85 rounded-2xl p-6 sm:p-7 border border-cream-dark/60 shadow-card flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-olive text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-sm">
                1
              </div>
              <div>
                <h3 className="font-bold text-ink text-base sm:text-lg">
                  {t.howItWorks.step1Title}
                </h3>
                <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                  {t.howItWorks.step1Desc}
                </p>
              </div>
            </div>
            <div className="bg-white/85 rounded-2xl p-6 sm:p-7 border border-cream-dark/60 shadow-card flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-wood-warm text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-sm">
                2
              </div>
              <div>
                <h3 className="font-bold text-ink text-base sm:text-lg">
                  {t.howItWorks.step2Title}
                </h3>
                <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                  {t.howItWorks.step2Desc}
                </p>
              </div>
            </div>
            <div className="bg-white/85 rounded-2xl p-6 sm:p-7 border border-cream-dark/60 shadow-card flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-olive text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-sm">
                3
              </div>
              <div>
                <h3 className="font-bold text-ink text-base sm:text-lg">
                  {t.howItWorks.step3Title}
                </h3>
                <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                  {t.howItWorks.step3Desc}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Product Overview & Customizer Native <dialog> Modal */}
      <ModalDialog
        open={Boolean(customizingProduct)}
        onClose={() => setCustomizingProduct(null)}
        title={localizedCustomizingProduct ? localizedCustomizingProduct.name : ''}
        badge={customizingProduct ? `#${customizingProduct.product_id}` : undefined}
      >
        {customizingProduct && localizedCustomizingProduct && livePricing && modalMode === 'OVERVIEW' && (
          <div className="p-5 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-6 bg-gradient-to-b from-white via-[#FAF8F4] to-[#EFEAE1] rounded-2xl border border-cream-dark/60 flex items-center justify-center p-6 min-h-[240px] sm:min-h-[300px]">
              <FurnitureSvg
                svgType={customizingProduct.svgType}
                name={localizedCustomizingProduct.name}
                selectedOptions={selectedOptionsList}
              />
            </div>
            <div className="md:col-span-6 space-y-4">
              <span className="inline-block text-xs font-bold uppercase tracking-wider text-olive bg-olive-light px-3 py-1 rounded-full">
                {translateCategory(customizingProduct.category)}
              </span>
              <h3 className="text-2xl font-extrabold text-ink">
                {localizedCustomizingProduct.name}
              </h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                {localizedCustomizingProduct.description}
              </p>
              <div className="bg-cream/60 rounded-2xl p-4 border border-cream-dark/60 space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">{t.catalog.basePrice}</span>
                  <span className="font-extrabold text-ink text-lg">
                    {formatCurrency(customizingProduct.base_price, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>{t.catalog.deliveryLabel}</span>
                  <span>{formatCurrency(customizingProduct.default_delivery_fee, lang)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={submittingQuote || Boolean(activeStaff)}
                  onClick={handleRequestQuotation}
                  className="inline-flex items-center justify-center gap-2 bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-bold text-sm px-5 py-3.5 rounded-xl transition-colors shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'tr' ? 'Sipariş Et' : 'Order Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('CUSTOMIZE')}
                  className="inline-flex items-center justify-center gap-2 bg-cream hover:bg-cream-dark text-ink font-bold text-sm px-5 py-3.5 rounded-xl border border-cream-dark transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0 text-olive" aria-hidden="true" />
                  <span>{t.catalog.customizeBtn}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {customizingProduct && localizedCustomizingProduct && livePricing && modalMode === 'CUSTOMIZE' && (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Live SVG Preview & Selected Summary */}
            <div className="lg:col-span-5 bg-cream/70 p-5 sm:p-7 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-cream-dark/70 space-y-5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-olive bg-white px-3 py-1.5 rounded-full shadow-xs border border-cream-dark/60">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" aria-hidden="true" />
                  {t.customizer.livePreview}
                </span>
                <span
                  className={`text-xs font-bold px-3 py-1.5 rounded-full border ${
                    selectedOptionsList.length <= MAX_PRODUCTION_CANCEL_OPTIONS
                      ? 'bg-olive-light text-olive border-olive/25'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {selectedOptionsList.length} {t.customizer.optionsUnit} •{' '}
                  {selectedOptionsList.length <= MAX_PRODUCTION_CANCEL_OPTIONS
                    ? t.customizer.cancellableNotice
                    : t.customizer.lockedNotice}
                </span>
              </div>

              <div className="min-h-[250px] sm:min-h-[300px] bg-gradient-to-b from-white via-[#FAF8F4] to-[#EFEAE1] rounded-2xl border border-cream-dark/60 flex items-center justify-center p-4 shadow-inner">
                <FurnitureSvg
                  svgType={customizingProduct.svgType}
                  name={localizedCustomizingProduct.name}
                  selectedOptions={selectedOptionsList}
                />
              </div>

              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                {localizedCustomizingProduct.description}
              </p>

              <div className="flex flex-wrap gap-1.5">
                {selectedOptionsList.length === 0 ? (
                  <span className="text-xs text-ink-muted italic">
                    {t.customizer.noOptionsSelected}
                  </span>
                ) : (
                  selectedOptionsList.map((opt) => (
                    <span
                      key={opt.option_id}
                      className="bg-white border border-cream-dark text-ink text-[11px] font-semibold px-2.5 py-1 rounded-full"
                    >
                      <span className="text-ink-muted">
                        {translateOptionGroup(opt.option_group).title}:
                      </span>{' '}
                      {translateOption(opt.option_value)}
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Right: Customization Options + Live Price Breakdown */}
            <div className="lg:col-span-7 p-5 sm:p-7 bg-white flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                {OPTION_GROUPS.map((group) => {
                  const groupOpts = optionsByGroup[group];
                  if (groupOpts.length === 0) return null;
                  const meta = translateOptionGroup(group);

                  return (
                    <div key={group}>
                      <div className="flex items-baseline justify-between gap-2 mb-2.5">
                        <h3 className="text-sm font-bold text-ink">{meta.title}</h3>
                        <span className="text-[11px] text-ink-muted">{meta.hint}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {groupOpts.map((opt) => {
                          const selected = selectedOptionIds.has(opt.option_id);
                          return (
                            <button
                              key={opt.option_id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleOption(opt)}
                              className={`flex items-center justify-between gap-3 p-3 rounded-2xl border-2 text-left transition-all ${
                                selected
                                  ? 'border-olive bg-olive-light/55 shadow-xs'
                                  : 'border-cream-dark/70 bg-canvas/50 hover:border-wood-oak/60'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {opt.swatchBg && (
                                  <span
                                    className="w-6 h-6 rounded-full shrink-0 border-2 border-white shadow-sm ring-1 ring-black/10"
                                    style={{ background: opt.swatchBg }}
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="text-xs sm:text-sm font-semibold text-ink truncate">
                                  {translateOption(opt.option_value)}
                                </span>
                              </div>
                              <span
                                className={`text-xs font-bold shrink-0 ${
                                  opt.extra_cost === 0 ? 'text-ink-muted' : 'text-olive'
                                }`}
                              >
                                {formatExtraCost(opt.extra_cost, lang)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-canvas rounded-2xl p-5 border border-cream-dark space-y-3">
                <h3 className="text-sm font-bold text-ink">{t.customizer.breakdownTitle}</h3>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-ink-muted">
                    <dt>
                      {t.customizer.basePrice} ({localizedCustomizingProduct.name})
                    </dt>
                    <dd className="font-semibold text-ink">
                      {formatCurrency(livePricing.basePrice, lang)}
                    </dd>
                  </div>

                  {selectedOptionsList.map((opt) => (
                    <div
                      key={opt.option_id}
                      className="flex justify-between text-xs text-ink-muted pl-2"
                    >
                      <dt>
                        • {translateOptionGroup(opt.option_group).title}:{' '}
                        {translateOption(opt.option_value)}
                      </dt>
                      <dd className="font-medium text-ink">
                        {formatExtraCost(opt.extra_cost, lang)}
                      </dd>
                    </div>
                  ))}

                  <div className="flex justify-between text-ink-muted">
                    <dt>{t.customizer.customizationTotal}</dt>
                    <dd className="font-semibold text-ink">
                      {formatCurrency(livePricing.optionsTotal, lang)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <dt>{t.customizer.deliveryFee}</dt>
                    <dd className="font-semibold text-ink">
                      {formatCurrency(livePricing.deliveryFee, lang)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-ink pt-2 border-t border-cream-dark">
                    <dt>{t.customizer.totalAmount}</dt>
                    <dd className="text-olive text-lg">
                      {formatCurrency(livePricing.totalAmount, lang)}
                    </dd>
                  </div>
                  <div className="flex justify-between items-center bg-olive-light/80 border border-olive/25 rounded-xl px-3.5 py-2.5 mt-2">
                    <dt className="text-xs font-bold text-olive">{t.customizer.depositNote}</dt>
                    <dd className="text-sm font-extrabold text-olive">
                      {formatCurrency(livePricing.requiredDeposit, lang)}
                    </dd>
                  </div>
                </dl>

                {lastCreatedQuoteId ? (
                  <div className="bg-white border border-olive/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-sm font-semibold text-olive">
                      <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>
                        {t.customizer.quoteCreatedPrefix} #Q-{lastCreatedQuoteId}{' '}
                        {t.customizer.quoteCreatedSuffix}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomizingProduct(null);
                        setScreen('CART');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 bg-olive hover:bg-olive-hover text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors"
                    >
                      {t.customizer.goToQuotations}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : activeCustomer ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-ink-muted">
                      {t.customizer.orderingAs}{' '}
                      <strong className="text-ink">{activeCustomer.full_name}</strong>
                    </p>
                    <button
                      type="button"
                      disabled={submittingQuote}
                      onClick={() => void handleRequestQuotation()}
                      className="inline-flex items-center justify-center gap-2 bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold px-6 py-3.5 rounded-2xl shadow-lg shadow-olive/15 transition-all text-sm"
                    >
                      {submittingQuote ? t.customizer.submitting : t.customizer.requestQuotation}
                    </button>
                  </div>
                ) : activeStaff ? (
                  <div className="bg-cream/80 border border-cream-dark rounded-2xl px-4 py-3 text-xs text-ink-muted">
                    {t.customizer.staffNotice}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-ink-muted">{t.customizer.guestPrompt}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingProductId(customizingProduct.product_id);
                        setCustomizingProduct(null);
                        setScreen('AUTH_PROFILE');
                      }}
                      className="inline-flex items-center justify-center gap-2 bg-olive hover:bg-olive-hover text-white font-semibold px-5 py-3 rounded-2xl shadow-sm transition-all text-sm shrink-0"
                    >
                      <LogIn className="w-4 h-4" aria-hidden="true" />
                      {t.customizer.signInToQuote}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
