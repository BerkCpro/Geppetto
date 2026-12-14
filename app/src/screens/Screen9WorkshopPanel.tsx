import React, { useState } from 'react';
import { BarChart3, Boxes, DollarSign, Hammer, Lock, ShieldCheck } from 'lucide-react';
import { AnalyticsPanel } from '../components/workshop/AnalyticsPanel';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import { Screen5AccountantDashboard } from './Screen5AccountantDashboard';
import { Screen6ProductionQualityDashboard } from './Screen6ProductionQualityDashboard';
import { Screen7WarehouseCatalogAdmin } from './Screen7WarehouseCatalogAdmin';

type WorkshopTab = 'PRODUCTION_QC' | 'ACCOUNTANT' | 'WAREHOUSE' | 'ANALYTICS';

export const Screen9WorkshopPanel: React.FC = () => {
  const { lang, translateRole } = useI18n();
  const { activeStaff } = useGeppetto();

  const initialTab: WorkshopTab =
    activeStaff?.role === 'ACCOUNTANT'
      ? 'ACCOUNTANT'
      : activeStaff?.role === 'WAREHOUSE_OFFICER'
        ? 'WAREHOUSE'
        : 'PRODUCTION_QC';

  const [activeTab, setActiveTab] = useState<WorkshopTab>(initialTab);

  if (!activeStaff) return null;

  const isTr = lang === 'tr';
  const role = activeStaff.role;

  const canProduction = role === 'ADMIN' || role === 'PRODUCTION_MANAGER';
  const canQc = role === 'ADMIN' || role === 'QUALITY_INSPECTOR';
  const canAccountant = role === 'ADMIN' || role === 'ACCOUNTANT';
  const canWarehouse = role === 'ADMIN' || role === 'WAREHOUSE_OFFICER';

  const tabs: {
    key: WorkshopTab;
    label: string;
    unlocked: boolean;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      key: 'PRODUCTION_QC',
      label: isTr ? 'Üretim & Kalite Kontrol' : 'Production & Quality Control',
      unlocked: canProduction || canQc,
      icon: Hammer,
    },
    {
      key: 'ACCOUNTANT',
      label: isTr ? 'Muhasebe & Revizyon' : 'Finance & Revisions',
      unlocked: canAccountant,
      icon: DollarSign,
    },
    {
      key: 'WAREHOUSE',
      label: isTr ? 'Depo & Malzeme Stokları' : 'Warehouse & Materials',
      unlocked: canWarehouse,
      icon: Boxes,
    },
    {
      key: 'ANALYTICS',
      label: isTr ? 'SQL Raporlar' : 'SQL Analytics',
      unlocked: true,
      icon: BarChart3,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
      {/* Role & Permissions Header */}
      <div className="bg-white rounded-3xl border border-cream-dark shadow-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-olive-light text-olive flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-olive">
              {isTr ? 'Atölye Paneli • RBAC Yetki Korumalı' : 'Workshop Panel • Role-Protected'}
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink">
              {translateRole(role)}
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              {isTr
                ? 'Tüm sekmeleri inceleyebilirsiniz; yalnızca aktif rolünüze ait işlemler açıktır, diğerleri kilitlidir.'
                : 'You can view all tabs; only actions authorized for your active role are unlocked.'}
            </p>
          </div>
        </div>

        {/* 3 Workshop Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map(({ key, label, unlocked, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all ${
                activeTab === key
                  ? 'bg-olive text-white shadow-xs'
                  : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
              {!unlocked && (
                <Lock className="w-3.5 h-3.5 opacity-75 shrink-0" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8">
        {activeTab === 'PRODUCTION_QC' && <Screen6ProductionQualityDashboard />}
        {activeTab === 'ACCOUNTANT' && <Screen5AccountantDashboard />}
        {activeTab === 'WAREHOUSE' && <Screen7WarehouseCatalogAdmin />}
        {activeTab === 'ANALYTICS' && <AnalyticsPanel />}
      </div>
    </div>
  );
};
