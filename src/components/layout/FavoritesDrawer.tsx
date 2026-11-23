import React from 'react';
import { ArrowRight, Heart, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useGeppetto } from '../../store/GeppettoContext';
import { formatCurrency } from '../../utils/format';
import { FurnitureSvg } from '../furniture/FurnitureSvg';

export const FavoritesDrawer: React.FC = () => {
  const { lang, translateProduct, translateCategory } = useI18n();
  const {
    db,
    favorites,
    toggleFavorite,
    favoritesDrawerOpen,
    setFavoritesDrawerOpen,
    setPendingProductId,
    setScreen,
  } = useGeppetto();

  if (!favoritesDrawerOpen) return null;

  const favoriteProducts = db.products.filter((p) => favorites.includes(p.product_id));

  const handleInspect = (productId: number) => {
    setFavoritesDrawerOpen(false);
    setPendingProductId(productId);
    setScreen('CATALOG');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={lang === 'tr' ? 'Favorilerim' : 'My Favorites'}>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink/35 backdrop-blur-xs transition-opacity"
        onClick={() => setFavoritesDrawerOpen(false)}
      />

      {/* Slide-over Panel */}
      <aside className="relative z-10 w-full max-w-md bg-canvas h-full shadow-2xl border-l border-cream-dark flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-cream-dark bg-white/70">
          <div className="flex items-center gap-2.5">
            <Heart className="w-5 h-5 text-olive fill-olive" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">
              {lang === 'tr' ? 'Favorilerim' : 'My Favorites'}
            </h2>
            <span className="bg-olive-light text-olive text-xs font-bold px-2 py-0.5 rounded-full">
              {favoriteProducts.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFavoritesDrawerOpen(false)}
            aria-label={lang === 'tr' ? 'Kapat' : 'Close'}
            className="p-2 rounded-full hover:bg-cream text-ink-muted hover:text-ink transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {favoriteProducts.length === 0 ? (
            <div className="text-center py-16 px-4">
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-cream flex items-center justify-center">
                <Heart className="w-7 h-7 text-ink-muted/60" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-ink">
                {lang === 'tr' ? 'Henüz favori ürününüz yok' : 'No favorite items yet'}
              </p>
              <p className="text-sm text-ink-muted mt-1.5">
                {lang === 'tr'
                  ? 'Beğendiğiniz mobilyaların üzerindeki kalp ikonuna tıklayarak buraya ekleyebilirsiniz.'
                  : 'Click the heart icon on any furniture piece to save it here.'}
              </p>
            </div>
          ) : (
            favoriteProducts.map((product) => {
              const display = translateProduct(product);
              return (
                <div
                  key={product.product_id}
                  className="bg-white rounded-2xl border border-cream-dark p-3.5 flex items-center gap-3.5 shadow-xs hover:border-olive/40 transition-colors"
                >
                  <div className="w-20 h-20 rounded-xl bg-cream/60 p-2 flex items-center justify-center shrink-0">
                    <FurnitureSvg svgType={product.svgType} name={display.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      {translateCategory(product.category)}
                    </span>
                    <h3 className="text-sm font-bold text-ink truncate">{display.name}</h3>
                    <p className="text-xs font-semibold text-olive mt-0.5">
                      {formatCurrency(product.base_price, lang)}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => handleInspect(product.product_id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-olive hover:text-olive-hover transition-colors"
                      >
                        <span>{lang === 'tr' ? 'Özelleştir' : 'Customize'}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(product.product_id)}
                    title={lang === 'tr' ? 'Favorilerden çıkar' : 'Remove from favorites'}
                    aria-label={lang === 'tr' ? 'Favorilerden çıkar' : 'Remove from favorites'}
                    className="p-2 rounded-full hover:bg-cream text-ink-muted hover:text-red-600 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
