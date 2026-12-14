import React, { useEffect } from 'react';
import { StaffLoginModal } from './components/auth/StaffLoginModal';
import { Footer } from './components/layout/Footer';
import { FavoritesDrawer } from './components/layout/FavoritesDrawer';
import { Header } from './components/layout/Header';
import { Toast } from './components/ui/Toast';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { Screen1AuthProfile } from './screens/Screen1AuthProfile';
import { Screen2CatalogCustomizer } from './screens/Screen2CatalogCustomizer';
import { Screen3Cart } from './screens/Screen3Cart';
import { Screen5AccountantDashboard } from './screens/Screen5AccountantDashboard';
import { Screen6ProductionQualityDashboard } from './screens/Screen6ProductionQualityDashboard';
import { Screen7WarehouseCatalogAdmin } from './screens/Screen7WarehouseCatalogAdmin';
import { Screen8StaffPortal } from './screens/Screen8StaffPortal';
import { Screen9WorkshopPanel } from './screens/Screen9WorkshopPanel';
import { GeppettoProvider, useGeppetto } from './store/GeppettoContext';
import { initModernUiEnhancements } from './utils/modernUiPolyfills';

const ActiveScreenView: React.FC = () => {
  const { t } = useI18n();
  const { activeScreen, activeStaff, isLoading } = useGeppetto();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [activeScreen]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
        <div className="inline-flex items-center gap-3 bg-white border border-cream-dark rounded-full px-6 py-3 shadow-card text-sm font-semibold text-ink-muted">
          <span className="w-2.5 h-2.5 rounded-full bg-olive animate-pulse" aria-hidden="true" />
          <span>{t.common.loading}</span>
        </div>
      </div>
    );
  }

  switch (activeScreen) {
    case 'AUTH_PROFILE':
      return <Screen1AuthProfile />;
    case 'CATALOG':
      return <Screen2CatalogCustomizer />;
    case 'CART':
    case 'QUOTATIONS':
    case 'ORDERS':
      return <Screen3Cart />;
    case 'WORKSHOP_PANEL':
      return activeStaff ? <Screen9WorkshopPanel /> : <Screen2CatalogCustomizer />;
    case 'ACCOUNTANT':
      return activeStaff ? <Screen5AccountantDashboard /> : <Screen2CatalogCustomizer />;
    case 'PRODUCTION_QC':
      return activeStaff ? <Screen6ProductionQualityDashboard /> : <Screen2CatalogCustomizer />;
    case 'WAREHOUSE_ADMIN':
      return activeStaff ? <Screen7WarehouseCatalogAdmin /> : <Screen2CatalogCustomizer />;
    case 'STAFF_PORTAL':
      return <Screen8StaffPortal />;
  }
};

export const App: React.FC = () => {
  useEffect(() => {
    return initModernUiEnhancements();
  }, []);

  return (
    <I18nProvider>
      <GeppettoProvider>
        <div className="min-h-screen flex flex-col bg-canvas text-ink">
          <Header />
          <main className="flex-1">
            <ActiveScreenView />
          </main>
          <Footer />
          <Toast />
          <FavoritesDrawer />
          <StaffLoginModal />
        </div>
      </GeppettoProvider>
    </I18nProvider>
  );
};

export default App;
