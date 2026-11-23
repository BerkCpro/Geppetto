import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CATEGORIES_EN,
  CATEGORIES_TR,
  getDictionary,
  MATERIALS_TR,
  OPTIONS_TR,
  PRODUCTS_TR,
  TranslationDict,
  UNITS_TR,
} from './translations';
import {
  InspectionResult,
  Language,
  OptionGroup,
  OrderStatus,
  PaymentType,
  Product,
  ProductCategory,
  QuotationStatus,
  SystemRole,
} from '../types/schema';

const LANG_STORAGE_KEY = 'geppetto_lang';

function readInitialLanguage(override?: Language): Language {
  if (override) return override;
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'tr' || saved === 'en') return saved;
    } catch {
      // ignore storage access issues
    }
  }
  return 'tr';
}

export interface I18nContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  t: TranslationDict;
  translateProduct: (product: Product) => Product;
  translateOption: (optionValue: string) => string;
  translateCategory: (category: ProductCategory) => string;
  translateCategorySubtitle: (category: ProductCategory) => string;
  translateMaterial: (name: string) => string;
  translateUnit: (unit: string) => string;
  translateStatus: (status: QuotationStatus | OrderStatus | PaymentType | InspectionResult) => string;
  translateRole: (role: SystemRole) => string;
  translateOptionGroup: (group: OptionGroup) => { title: string; hint: string };
  translateError: (code?: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode; initialLang?: Language }> = ({
  children,
  initialLang,
}) => {
  const [lang, setLangState] = useState<Language>(() => readInitialLanguage(initialLang));

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.title =
        lang === 'tr'
          ? 'Geppetto — Özel Tasarım Ahşap Mobilya'
          : 'Geppetto — Custom-Made Wooden Furniture';
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const t = getDictionary(lang);

  const translateProduct = useCallback(
    (product: Product): Product => {
      if (lang === 'en') return product;
      const trItem = PRODUCTS_TR[product.name];
      if (!trItem) return product;
      return {
        ...product,
        name: trItem.name,
        description: trItem.description,
        badge: trItem.badge,
      };
    },
    [lang]
  );

  const translateOption = useCallback(
    (optionValue: string): string => {
      if (lang === 'en') return optionValue;
      return OPTIONS_TR[optionValue] ?? optionValue;
    },
    [lang]
  );

  const translateCategory = useCallback(
    (category: ProductCategory): string => {
      return lang === 'tr' ? CATEGORIES_TR[category].name : CATEGORIES_EN[category].name;
    },
    [lang]
  );

  const translateCategorySubtitle = useCallback(
    (category: ProductCategory): string => {
      return lang === 'tr'
        ? CATEGORIES_TR[category].subtitle
        : CATEGORIES_EN[category].subtitle;
    },
    [lang]
  );

  const translateMaterial = useCallback(
    (name: string): string => {
      if (lang === 'en') return name;
      return MATERIALS_TR[name] ?? name;
    },
    [lang]
  );

  const translateUnit = useCallback(
    (unit: string): string => {
      if (lang === 'en') return unit;
      return UNITS_TR[unit] ?? unit;
    },
    [lang]
  );

  const translateStatus = useCallback(
    (status: QuotationStatus | OrderStatus | PaymentType | InspectionResult): string => {
      return t.statuses[status] ?? status;
    },
    [t]
  );

  const translateRole = useCallback(
    (role: SystemRole): string => {
      return t.roles[role] ?? role;
    },
    [t]
  );

  const translateOptionGroup = useCallback(
    (group: OptionGroup): { title: string; hint: string } => {
      return t.optionGroups[group];
    },
    [t]
  );

  const translateError = useCallback(
    (code?: string, fallback?: string): string => {
      if (code && t.errors[code]) {
        return t.errors[code];
      }
      return fallback || t.errors.INTERNAL_ERROR;
    },
    [t]
  );

  return (
    <I18nContext.Provider
      value={{
        lang,
        setLang,
        t,
        translateProduct,
        translateOption,
        translateCategory,
        translateCategorySubtitle,
        translateMaterial,
        translateUnit,
        translateStatus,
        translateRole,
        translateOptionGroup,
        translateError,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
