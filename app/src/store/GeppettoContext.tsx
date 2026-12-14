import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, ApiResponse } from '../api/client';
import { createInitialPublicState } from '../data/publicCatalog';
import { useI18n } from '../i18n/I18nContext';
import {
  ActionResult,
  AppScreen,
  AuthSession,
  Customer,
  CustomizationOption,
  FurnitureSvgType,
  GeppettoDatabase,
  InspectionResult,
  OptionGroup,
  OrderStatus,
  PaymentMethod,
  ProductCategory,
  Quotation,
  StaffRole,
  StaffUser,
  SystemRole,
} from '../types/schema';
import { calculateQuotationPricing } from '../utils/businessRules';

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface BootstrapPayload {
  setupRequired: boolean;
  session: AuthSession;
  db: GeppettoDatabase;
}

const STAFF_SCREENS: readonly AppScreen[] = [
  'ACCOUNTANT',
  'PRODUCTION_QC',
  'WAREHOUSE_ADMIN',
];

export interface GeppettoContextValue {
  db: GeppettoDatabase;
  session: AuthSession;
  setupRequired: boolean;
  isLoading: boolean;
  activeRole: SystemRole;
  activeScreen: AppScreen;
  activeCustomerId: number | null;
  activeCustomer: Customer | null;
  activeStaff: StaffUser | null;
  toast: ToastNotice | null;
  pendingProductId: number | null;
  setPendingProductId: (id: number | null) => void;
  staffLoginModalOpen: boolean;
  setStaffLoginModalOpen: (open: boolean) => void;
  favorites: number[];
  toggleFavorite: (productId: number) => void;
  favoritesOnly: boolean;
  setFavoritesOnly: (only: boolean) => void;
  favoritesDrawerOpen: boolean;
  setFavoritesDrawerOpen: (open: boolean) => void;
  catalogSearch: string;
  setCatalogSearch: (query: string) => void;

  setScreen: (screen: AppScreen) => void;
  showToast: (message: string, tone?: ToastNotice['tone']) => void;
  dismissToast: () => void;
  refreshBootstrap: () => Promise<BootstrapPayload | null>;

  // Customer Auth & Profile
  loginCustomer: (email: string, password: string) => Promise<ActionResult>;
  signUpCustomer: (input: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    defaultAddress?: string;
  }) => Promise<ActionResult>;
  logout: () => Promise<void>;
  updateCustomerProfile: (input: {
    fullName: string;
    phone?: string;
    defaultAddress?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<ActionResult>;
  deleteCustomerAccount: () => Promise<ActionResult>;

  // Staff Portal & Admin
  setupInitialAdmin: (input: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<ActionResult>;
  loginStaff: (email: string, password: string) => Promise<ActionResult>;
  quickLoginStaff: (
    role: Exclude<StaffRole, 'ADMIN'>,
    accessCode?: string
  ) => Promise<ActionResult>;
  createStaffUser: (input: {
    fullName: string;
    email: string;
    password: string;
    role: StaffRole;
  }) => Promise<ActionResult>;
  deleteStaffUser: (staffId: number) => Promise<ActionResult>;

  // Quotations & Orders
  requestQuotation: (input: { productId: number; optionIds: number[] }) => Promise<ActionResult>;
  acceptQuotation: (quotationId: number, deliveryAddress: string) => Promise<ActionResult>;
  recordCustomerPayment: (
    orderId: number,
    paymentType: 'DEPOSIT' | 'BALANCE',
    details?: { paymentMethod: PaymentMethod; referenceNote?: string }
  ) => Promise<ActionResult>;
  cancelOrder: (orderId: number) => Promise<ActionResult>;

  // Accountant
  createDesignRevision: (input: {
    sourceQuotationId: number;
    optionIds: number[];
    deliveryFee: number;
  }) => Promise<ActionResult>;
  issueRefund: (orderId: number, amount: number, note?: string) => Promise<ActionResult>;
  issueInvoice: (orderId: number) => Promise<ActionResult>;

  // Production & QC
  transitionOrderStatus: (
    orderId: number,
    targetStatus: OrderStatus,
    note?: string
  ) => Promise<ActionResult>;
  submitQualityInspection: (
    orderId: number,
    result: InspectionResult,
    notes: string
  ) => Promise<ActionResult>;

  // Warehouse & Catalog
  updateMaterialStock: (materialId: number, qtyOnHand: number) => Promise<ActionResult>;
  scheduleMaterialRestock: (
    materialId: number,
    restockQty: number,
    restockDate: string
  ) => Promise<ActionResult>;
  receiveMaterialRestock: (materialId: number) => Promise<ActionResult>;
  createMaterial: (input: {
    name: string;
    unit: string;
    qtyOnHand: number;
    lowStockThreshold: number;
  }) => Promise<ActionResult>;
  deleteMaterial: (materialId: number) => Promise<ActionResult>;
  logShipment: (input: {
    materialId: number;
    supplierName: string;
    unitCost: number;
    qtyReceived: number;
  }) => Promise<ActionResult>;
  createProduct: (input: {
    name: string;
    basePrice: number;
    category: ProductCategory;
    description: string;
    svgType: FurnitureSvgType;
    defaultDeliveryFee: number;
    badge: string;
  }) => Promise<ActionResult>;
  updateProduct: (
    productId: number,
    input: {
      name: string;
      basePrice: number;
      category: ProductCategory;
      description: string;
      defaultDeliveryFee: number;
    }
  ) => Promise<ActionResult>;
  deleteProduct: (productId: number) => Promise<ActionResult>;
  createCustomizationOption: (input: {
    productId: number;
    optionGroup: OptionGroup;
    optionValue: string;
    extraCost: number;
  }) => Promise<ActionResult>;
  updateCustomizationOption: (
    optionId: number,
    input: {
      optionValue: string;
      extraCost: number;
    }
  ) => Promise<ActionResult>;
  deleteCustomizationOption: (optionId: number) => Promise<ActionResult>;
  upsertProductMaterial: (
    productId: number,
    materialId: number,
    qtyRequired: number
  ) => Promise<ActionResult>;
  deleteProductMaterial: (productId: number, materialId: number) => Promise<ActionResult>;

  // Read helper
  getQuotationDetails: (quotation: Quotation) => {
    product: GeppettoDatabase['products'][number] | undefined;
    options: CustomizationOption[];
    pricing: ReturnType<typeof calculateQuotationPricing>;
    linkedOrder: GeppettoDatabase['orders'][number] | undefined;
  };
}

const GeppettoContext = createContext<GeppettoContextValue | null>(null);

export const GeppettoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, t, translateError } = useI18n();

  const [db, setDb] = useState<GeppettoDatabase>(createInitialPublicState);
  const [session, setSession] = useState<AuthSession>(null);
  const [setupRequired, setSetupRequired] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(() => typeof window !== 'undefined');
  const [activeScreen, setActiveScreen] = useState<AppScreen>('CATALOG');
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [pendingProductId, setPendingProductId] = useState<number | null>(null);
  const [staffLoginModalOpen, setStaffLoginModalOpen] = useState<boolean>(false);
  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('geppetto_favorites');
      return saved ? (JSON.parse(saved) as number[]) : [];
    } catch {
      return [];
    }
  });
  const [favoritesOnly, setFavoritesOnly] = useState<boolean>(false);
  const [favoritesDrawerOpen, setFavoritesDrawerOpen] = useState<boolean>(false);
  const [catalogSearch, setCatalogSearch] = useState<string>('');

  const toggleFavorite = useCallback((productId: number) => {
    setFavorites((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        localStorage.setItem('geppetto_favorites', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const showToast = useCallback((message: string, tone: ToastNotice['tone'] = 'info') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const refreshBootstrap = useCallback(async (): Promise<BootstrapPayload | null> => {
    const res = await apiRequest<BootstrapPayload>('/api/bootstrap');
    if (res.ok && res.data) {
      setDb(res.data.db);
      setSession(res.data.session);
      setSetupRequired(res.data.setupRequired);
      setIsLoading(false);
      return res.data;
    }
    setIsLoading(false);
    return null;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    void refreshBootstrap();
  }, [refreshBootstrap]);

  const activeCustomer = session?.kind === 'CUSTOMER' ? session.customer : null;
  const activeStaff = session?.kind === 'STAFF' ? session.staff : null;
  const activeCustomerId = activeCustomer?.customer_id ?? null;
  const activeRole: SystemRole = session
    ? session.kind === 'CUSTOMER'
      ? 'CUSTOMER'
      : session.staff.role
    : 'CUSTOMER';

  const setScreen = useCallback(
    (screen: AppScreen) => {
      if (STAFF_SCREENS.includes(screen) || screen === 'WORKSHOP_PANEL') {
        if (!activeStaff) {
          showToast(t.errors.UNAUTHORIZED_WORKSHOP, 'error');
          setActiveScreen('CATALOG');
          return;
        }
      }
      if (screen === 'STAFF_PORTAL' && activeCustomer) {
        showToast(t.errors.UNAUTHORIZED_WORKSHOP, 'error');
        setActiveScreen('CATALOG');
        return;
      }
      setActiveScreen(screen);
    },
    [activeCustomer, activeStaff, showToast, t.errors.UNAUTHORIZED_WORKSHOP]
  );

  const handleFailure = useCallback(
    (res: ApiResponse<unknown>): ActionResult => {
      const msg = translateError(res.code, res.message);
      showToast(msg, 'error');
      return { ok: false, message: msg, code: res.code };
    },
    [showToast, translateError]
  );

  const loginCustomer = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number; customer: Customer }>(
        '/api/auth/login',
        { method: 'POST', body: { email, password } }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.auth.signedInToast, 'success');
      setActiveScreen('CATALOG');
      return { ok: true, message: t.auth.signedInToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.auth.signedInToast]
  );

  const signUpCustomer = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password: string;
      phone?: string;
      defaultAddress?: string;
    }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number; customer: Customer }>(
        '/api/auth/register',
        { method: 'POST', body: input }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.auth.registeredToast, 'success');
      setActiveScreen('CATALOG');
      return { ok: true, message: t.auth.registeredToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.auth.registeredToast]
  );

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setPendingProductId(null);
    await refreshBootstrap();
    setActiveScreen((prev) => (prev === 'AUTH_PROFILE' ? 'AUTH_PROFILE' : 'CATALOG'));
    showToast(t.auth.signedOutToast, 'info');
  }, [refreshBootstrap, showToast, t.auth.signedOutToast]);

  const updateCustomerProfile = useCallback(
    async (input: {
      fullName: string;
      phone?: string;
      defaultAddress?: string;
      currentPassword?: string;
      newPassword?: string;
    }): Promise<ActionResult> => {
      const res = await apiRequest('/api/auth/profile', { method: 'PATCH', body: input });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.profile.profileSavedToast, 'success');
      return { ok: true, message: t.profile.profileSavedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.profile.profileSavedToast]
  );

  const deleteCustomerAccount = useCallback(async (): Promise<ActionResult> => {
    const res = await apiRequest('/api/auth/account', { method: 'DELETE' });
    if (!res.ok) return handleFailure(res);
    await refreshBootstrap();
    setActiveScreen('CATALOG');
    showToast(t.profile.accountDeletedToast, 'success');
    return { ok: true, message: t.profile.accountDeletedToast };
  }, [handleFailure, refreshBootstrap, showToast, t.profile.accountDeletedToast]);

  const setupInitialAdmin = useCallback(
    async (input: { fullName: string; email: string; password: string }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number; staff: StaffUser }>(
        '/api/staff/setup',
        { method: 'POST', body: input }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      setActiveScreen('STAFF_PORTAL');
      showToast(t.staffPortal.setupCompleteToast, 'success');
      return { ok: true, message: t.staffPortal.setupCompleteToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.staffPortal.setupCompleteToast]
  );

  const loginStaff = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number; staff: StaffUser }>(
        '/api/staff/login',
        { method: 'POST', body: { email, password } }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      setStaffLoginModalOpen(false);
      setActiveScreen('WORKSHOP_PANEL');
      showToast(t.staffPortal.staffLoginToast, 'success');
      return { ok: true, message: t.staffPortal.staffLoginToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.staffPortal.staffLoginToast]
  );

  const quickLoginStaff = useCallback(
    async (
      role: Exclude<StaffRole, 'ADMIN'>,
      accessCode?: string
    ): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number; staff: StaffUser }>(
        '/api/staff/access-login',
        {
          method: 'POST',
          body: accessCode !== undefined ? { role, accessCode } : { role },
        }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      setStaffLoginModalOpen(false);
      setActiveScreen('WORKSHOP_PANEL');
      showToast(t.staffPortal.staffLoginToast, 'success');
      return { ok: true, message: t.staffPortal.staffLoginToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.staffPortal.staffLoginToast]
  );

  const createStaffUser = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password: string;
      role: StaffRole;
    }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>('/api/staff/users', {
        method: 'POST',
        body: input,
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.staffPortal.staffCreatedToast, 'success');
      return { ok: true, message: t.staffPortal.staffCreatedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.staffPortal.staffCreatedToast]
  );

  const deleteStaffUser = useCallback(
    async (staffId: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/staff/users/${staffId}`, { method: 'DELETE' });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.staffPortal.staffRemovedToast, 'info');
      return { ok: true, message: t.staffPortal.staffRemovedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.staffPortal.staffRemovedToast]
  );

  const requestQuotation = useCallback(
    async (input: { productId: number; optionIds: number[] }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>('/api/quotations', {
        method: 'POST',
        body: input,
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      const msg = `${t.customizer.quoteCreatedPrefix} #Q-${res.data?.id} ${t.customizer.quoteCreatedSuffix}`;
      showToast(msg, 'success');
      return { ok: true, message: msg, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.customizer.quoteCreatedPrefix, t.customizer.quoteCreatedSuffix]
  );

  const acceptQuotation = useCallback(
    async (quotationId: number, deliveryAddress: string): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>(
        `/api/quotations/${quotationId}/accept`,
        { method: 'POST', body: { deliveryAddress } }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.quotations.quoteAcceptedToast, 'success');
      return { ok: true, message: t.quotations.quoteAcceptedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.quotations.quoteAcceptedToast]
  );

  const recordCustomerPayment = useCallback(
    async (
      orderId: number,
      paymentType: 'DEPOSIT' | 'BALANCE',
      details?: { paymentMethod: PaymentMethod; referenceNote?: string }
    ): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>(
        `/api/orders/${orderId}/payments`,
        {
          method: 'POST',
          body: {
            paymentType,
            paymentMethod: details?.paymentMethod ?? 'CARD',
            referenceNote: details?.referenceNote ?? '',
          },
        }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.orders.paymentRecordedToast, 'success');
      return { ok: true, message: t.orders.paymentRecordedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.orders.paymentRecordedToast]
  );

  const cancelOrder = useCallback(
    async (orderId: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/orders/${orderId}/cancel`, { method: 'POST' });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.orders.orderCancelledToast, 'info');
      return { ok: true, message: t.orders.orderCancelledToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.orders.orderCancelledToast]
  );

  const createDesignRevision = useCallback(
    async (input: {
      sourceQuotationId: number;
      optionIds: number[];
      deliveryFee: number;
    }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>(
        `/api/quotations/${input.sourceQuotationId}/revisions`,
        {
          method: 'POST',
          body: { optionIds: input.optionIds, deliveryFee: input.deliveryFee },
        }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.accountant.revisionCreatedToast, 'success');
      return { ok: true, message: t.accountant.revisionCreatedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.accountant.revisionCreatedToast]
  );

  const issueRefund = useCallback(
    async (orderId: number, amount: number, note?: string): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>(
        `/api/orders/${orderId}/refunds`,
        { method: 'POST', body: { amount, note } }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.accountant.refundRecordedToast, 'success');
      return { ok: true, message: t.accountant.refundRecordedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.accountant.refundRecordedToast]
  );

  const issueInvoice = useCallback(
    async (orderId: number): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; doc_year: number; doc_number: number }>(
        `/api/orders/${orderId}/invoice`,
        { method: 'POST' }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      const docCode = `INV-${res.data?.doc_year}-${String(res.data?.doc_number ?? '').padStart(4, '0')}`;
      const msg =
        lang === 'tr' ? `Boşluksuz fatura kesildi: ${docCode}` : `Gapless invoice issued: ${docCode}`;
      showToast(msg, 'success');
      return { ok: true, message: msg };
    },
    [handleFailure, lang, refreshBootstrap, showToast]
  );

  const transitionOrderStatus = useCallback(
    async (orderId: number, targetStatus: OrderStatus, note?: string): Promise<ActionResult> => {
      const res = await apiRequest(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        body: { targetStatus, note },
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.production.transitionedToast, 'success');
      return { ok: true, message: t.production.transitionedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.production.transitionedToast]
  );

  const submitQualityInspection = useCallback(
    async (orderId: number, result: InspectionResult, notes: string): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>(
        `/api/orders/${orderId}/inspections`,
        { method: 'POST', body: { result, notes } }
      );
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.production.inspectionSavedToast, result === 'PASS' ? 'success' : 'info');
      return { ok: true, message: t.production.inspectionSavedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.production.inspectionSavedToast]
  );

  const updateMaterialStock = useCallback(
    async (materialId: number, qtyOnHand: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/materials/${materialId}/stock`, {
        method: 'PATCH',
        body: { qtyOnHand },
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.stockSavedToast, 'success');
      return { ok: true, message: t.warehouse.stockSavedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.stockSavedToast]
  );

  const scheduleMaterialRestock = useCallback(
    async (materialId: number, restockQty: number, restockDate: string): Promise<ActionResult> => {
      const res = await apiRequest(`/api/materials/${materialId}/restock`, {
        method: 'POST',
        body: { restockQty, restockDate },
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.restockScheduledToast, 'success');
      return { ok: true, message: t.warehouse.restockScheduledToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.restockScheduledToast]
  );

  const receiveMaterialRestock = useCallback(
    async (materialId: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/materials/${materialId}/receive-restock`, {
        method: 'POST',
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.restockReceivedToast, 'success');
      return { ok: true, message: t.warehouse.restockReceivedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.restockReceivedToast]
  );

  const createMaterial = useCallback(
    async (input: {
      name: string;
      unit: string;
      qtyOnHand: number;
      lowStockThreshold: number;
    }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>('/api/materials', {
        method: 'POST',
        body: input,
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.materialAddedToast, 'success');
      return { ok: true, message: t.warehouse.materialAddedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.materialAddedToast]
  );

  const deleteMaterial = useCallback(
    async (materialId: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/materials/${materialId}`, { method: 'DELETE' });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      const msg = lang === 'tr' ? 'Hammadde veritabanından silindi.' : 'Material deleted from database.';
      showToast(msg, 'info');
      return { ok: true, message: msg };
    },
    [handleFailure, lang, refreshBootstrap, showToast]
  );

  const logShipment = useCallback(
    async (input: {
      materialId: number;
      supplierName: string;
      unitCost: number;
      qtyReceived: number;
    }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>('/api/shipments', {
        method: 'POST',
        body: input,
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      const msg =
        lang === 'tr' ? 'Yeni hammadde sevkiyatı (FIFO) kaydedildi.' : 'New material shipment (FIFO) logged.';
      showToast(msg, 'success');
      return { ok: true, message: msg, id: res.data?.id };
    },
    [handleFailure, lang, refreshBootstrap, showToast]
  );

  const createProduct = useCallback(
    async (input: {
      name: string;
      basePrice: number;
      category: ProductCategory;
      description: string;
      svgType: FurnitureSvgType;
      defaultDeliveryFee: number;
      badge: string;
    }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>('/api/products', {
        method: 'POST',
        body: input,
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.productAddedToast, 'success');
      return { ok: true, message: t.warehouse.productAddedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.productAddedToast]
  );

  const updateProduct = useCallback(
    async (
      productId: number,
      input: {
        name: string;
        basePrice: number;
        category: ProductCategory;
        description: string;
        defaultDeliveryFee: number;
      }
    ): Promise<ActionResult> => {
      const res = await apiRequest(`/api/products/${productId}`, {
        method: 'PATCH',
        body: input,
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.productUpdatedToast, 'success');
      return { ok: true, message: t.warehouse.productUpdatedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.productUpdatedToast]
  );

  const deleteProduct = useCallback(
    async (productId: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/products/${productId}`, { method: 'DELETE' });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      const msg = lang === 'tr' ? 'Ürün katalogdan silindi.' : 'Product deleted from catalog.';
      showToast(msg, 'info');
      return { ok: true, message: msg };
    },
    [handleFailure, lang, refreshBootstrap, showToast]
  );

  const createCustomizationOption = useCallback(
    async (input: {
      productId: number;
      optionGroup: OptionGroup;
      optionValue: string;
      extraCost: number;
    }): Promise<ActionResult> => {
      const res = await apiRequest<{ ok: boolean; id: number }>('/api/options', {
        method: 'POST',
        body: input,
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.optionAddedToast, 'success');
      return { ok: true, message: t.warehouse.optionAddedToast, id: res.data?.id };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.optionAddedToast]
  );

  const updateCustomizationOption = useCallback(
    async (
      optionId: number,
      input: { optionValue: string; extraCost: number }
    ): Promise<ActionResult> => {
      const res = await apiRequest(`/api/options/${optionId}`, {
        method: 'PATCH',
        body: input,
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      const msg = lang === 'tr' ? 'Özelleştirme seçeneği güncellendi.' : 'Customization option updated.';
      showToast(msg, 'success');
      return { ok: true, message: msg };
    },
    [handleFailure, lang, refreshBootstrap, showToast]
  );

  const deleteCustomizationOption = useCallback(
    async (optionId: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/options/${optionId}`, { method: 'DELETE' });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.optionDeletedToast, 'info');
      return { ok: true, message: t.warehouse.optionDeletedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.optionDeletedToast]
  );

  const upsertProductMaterial = useCallback(
    async (productId: number, materialId: number, qtyRequired: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/products/${productId}/bom`, {
        method: 'PUT',
        body: { materialId, qtyRequired },
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.bomSavedToast, 'success');
      return { ok: true, message: t.warehouse.bomSavedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.bomSavedToast]
  );

  const deleteProductMaterial = useCallback(
    async (productId: number, materialId: number): Promise<ActionResult> => {
      const res = await apiRequest(`/api/products/${productId}/bom/${materialId}`, {
        method: 'DELETE',
      });
      if (!res.ok) return handleFailure(res);
      await refreshBootstrap();
      showToast(t.warehouse.bomRemovedToast, 'info');
      return { ok: true, message: t.warehouse.bomRemovedToast };
    },
    [handleFailure, refreshBootstrap, showToast, t.warehouse.bomRemovedToast]
  );

  const getQuotationDetails = useCallback(
    (quotation: Quotation) => {
      const product = db.products.find((p) => p.product_id === quotation.product_id);
      const linkedQos = db.quotationOptions.filter(
        (qo) => qo.quotation_id === quotation.quotation_id
      );
      const options = linkedQos
        .map((qo) => {
          const opt = db.customizationOptions.find((o) => o.option_id === qo.option_id);
          if (!opt) return undefined;
          return qo.extra_cost_at_quote !== undefined
            ? { ...opt, extra_cost: qo.extra_cost_at_quote }
            : opt;
        })
        .filter((o): o is CustomizationOption => Boolean(o));
      const pricing = calculateQuotationPricing(
        quotation.base_price_at_quote ?? product?.base_price ?? 0,
        options,
        quotation.delivery_fee
      );
      const linkedOrder = db.orders.find((o) => o.quotation_id === quotation.quotation_id);
      return { product, options, pricing, linkedOrder };
    },
    [db.customizationOptions, db.orders, db.products, db.quotationOptions]
  );

  const value: GeppettoContextValue = useMemo(
    () => ({
      db,
      session,
      setupRequired,
      isLoading,
      activeRole,
      activeScreen,
      activeCustomerId,
      activeCustomer,
      activeStaff,
      toast,
      pendingProductId,
      setPendingProductId,
      staffLoginModalOpen,
      setStaffLoginModalOpen,
      favorites,
      toggleFavorite,
      favoritesOnly,
      setFavoritesOnly,
      favoritesDrawerOpen,
      setFavoritesDrawerOpen,
      catalogSearch,
      setCatalogSearch,
      setScreen,
      showToast,
      dismissToast,
      refreshBootstrap,
      loginCustomer,
      signUpCustomer,
      logout,
      updateCustomerProfile,
      deleteCustomerAccount,
      setupInitialAdmin,
      loginStaff,
      quickLoginStaff,
      createStaffUser,
      deleteStaffUser,
      requestQuotation,
      acceptQuotation,
      recordCustomerPayment,
      cancelOrder,
      createDesignRevision,
      issueRefund,
      issueInvoice,
      transitionOrderStatus,
      submitQualityInspection,
      updateMaterialStock,
      scheduleMaterialRestock,
      receiveMaterialRestock,
      createMaterial,
      deleteMaterial,
      logShipment,
      createProduct,
      updateProduct,
      deleteProduct,
      createCustomizationOption,
      updateCustomizationOption,
      deleteCustomizationOption,
      upsertProductMaterial,
      deleteProductMaterial,
      getQuotationDetails,
    }),
    [
      db,
      session,
      setupRequired,
      isLoading,
      activeRole,
      activeScreen,
      activeCustomerId,
      activeCustomer,
      activeStaff,
      toast,
      pendingProductId,
      staffLoginModalOpen,
      favorites,
      toggleFavorite,
      favoritesOnly,
      setFavoritesOnly,
      favoritesDrawerOpen,
      setFavoritesDrawerOpen,
      catalogSearch,
      setScreen,
      showToast,
      dismissToast,
      refreshBootstrap,
      loginCustomer,
      signUpCustomer,
      logout,
      updateCustomerProfile,
      deleteCustomerAccount,
      setupInitialAdmin,
      loginStaff,
      quickLoginStaff,
      createStaffUser,
      deleteStaffUser,
      requestQuotation,
      acceptQuotation,
      recordCustomerPayment,
      cancelOrder,
      createDesignRevision,
      issueRefund,
      issueInvoice,
      transitionOrderStatus,
      submitQualityInspection,
      updateMaterialStock,
      scheduleMaterialRestock,
      receiveMaterialRestock,
      createMaterial,
      deleteMaterial,
      logShipment,
      createProduct,
      updateProduct,
      deleteProduct,
      createCustomizationOption,
      updateCustomizationOption,
      deleteCustomizationOption,
      upsertProductMaterial,
      deleteProductMaterial,
      getQuotationDetails,
    ]
  );

  return <GeppettoContext.Provider value={value}>{children}</GeppettoContext.Provider>;
};

export function useGeppetto(): GeppettoContextValue {
  const ctx = useContext(GeppettoContext);
  if (!ctx) throw new Error('useGeppetto must be used within GeppettoProvider');
  return ctx;
}
