import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  ClipboardCheck,
  Hammer,
  PackageCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { FurnitureSvg } from '../components/furniture/FurnitureSvg';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import { OrderStatus } from '../types/schema';
import {
  calculateOrderFinancials,
  canDispatchOrder,
  canMoveToReadyForDelivery,
  evaluateProductionReadiness,
} from '../utils/businessRules';
import { formatCurrency, formatDateTime } from '../utils/format';

export const Screen6ProductionQualityDashboard: React.FC = () => {
  const {
    lang,
    t,
    translateProduct,
    translateOption,
    translateOptionGroup,
    translateMaterial,
    translateUnit,
    translateStatus,
  } = useI18n();

  const {
    db,
    activeStaff,
    getQuotationDetails,
    transitionOrderStatus,
    submitQualityInspection,
  } = useGeppetto();

  const isAdmin = activeStaff?.role === 'ADMIN';
  const canProdAct = isAdmin || activeStaff?.role === 'PRODUCTION_MANAGER';
  const canQcAct = isAdmin || activeStaff?.role === 'QUALITY_INSPECTOR';
  const [viewMode, setViewMode] = useState<'PRODUCTION' | 'QC'>(
    activeStaff?.role === 'QUALITY_INSPECTOR' ? 'QC' : 'PRODUCTION'
  );
  const isQualityInspector = viewMode === 'QC';

  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [blockAlerts, setBlockAlerts] = useState<Record<number, string>>({});
  const [qcNotes, setQcNotes] = useState<Record<number, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);

  const activeOrders = useMemo(
    () =>
      [...db.orders]
        .filter((o) => statusFilter === 'ALL' || o.status === statusFilter)
        .sort((a, b) => a.order_id - b.order_id),
    [db.orders, statusFilter]
  );

  const qcOrders = useMemo(
    () =>
      db.orders
        .filter((o) => o.status === 'QUALITY_CHECK')
        .sort((a, b) => a.order_id - b.order_id),
    [db.orders]
  );

  const handleTransition = async (orderId: number, targetStatus: OrderStatus) => {
    setBusyOrderId(orderId);
    const res = await transitionOrderStatus(orderId, targetStatus);
    setBusyOrderId(null);
    if (!res.ok) {
      setBlockAlerts((prev) => ({ ...prev, [orderId]: res.message }));
    } else {
      setBlockAlerts((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    }
  };

  const handleInspect = async (orderId: number, result: 'PASS' | 'FAIL') => {
    const notes =
      qcNotes[orderId]?.trim() ||
      (result === 'PASS' ? t.production.defaultPassNote : t.production.defaultFailNote);
    setBusyOrderId(orderId);
    const res = await submitQualityInspection(orderId, result, notes);
    setBusyOrderId(null);
    if (res.ok) {
      setQcNotes((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-olive">
            {isQualityInspector ? t.production.eyebrowQc : t.production.eyebrowProd}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
            {isQualityInspector ? t.production.titleQc : t.production.titleProd}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isQualityInspector ? t.production.subtitleQc : t.production.subtitleProd}
          </p>
        </div>

        <div className="flex items-center gap-2 bg-cream p-1 rounded-full border border-cream-dark self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('PRODUCTION')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
              !isQualityInspector
                ? 'bg-olive text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {t.production.toggleProd}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('QC')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
              isQualityInspector
                ? 'bg-olive text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {t.production.toggleQc} ({qcOrders.length})
          </button>
        </div>
      </div>

      {/* QUALITY INSPECTOR VIEW */}
      {isQualityInspector ? (
        <div className="space-y-6">
          {qcOrders.length === 0 ? (
            <div className="bg-white rounded-3xl border border-cream-dark p-12 text-center shadow-card">
              <ClipboardCheck className="w-10 h-10 text-olive mx-auto mb-3" aria-hidden="true" />
              <h2 className="text-lg font-bold text-ink">{t.production.noQcTitle}</h2>
              <p className="text-sm text-ink-muted mt-1">{t.production.noQcDesc}</p>
            </div>
          ) : (
            qcOrders.map((order) => {
              const quote = db.quotations.find((q) => q.quotation_id === order.quotation_id);
              if (!quote) return null;
              const customer = db.customers.find((c) => c.customer_id === order.customer_id);
              const { product, options } = getQuotationDetails(quote);
              const displayProduct = product ? translateProduct(product) : undefined;
              const pastInspections = db.qualityInspections.filter(
                (i) => i.order_id === order.order_id
              );
              const qcRelease = canMoveToReadyForDelivery(
                order,
                db.qualityInspections,
                db.orderStatusHistory
              );
              const isBusy = busyOrderId === order.order_id;

              return (
                <article
                  key={order.order_id}
                  className="bg-white rounded-3xl border border-cream-dark shadow-card overflow-hidden"
                >
                  <div className="px-6 py-4 bg-cream/65 border-b border-cream-dark flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-base font-extrabold text-ink">
                        #{order.order_id}
                      </span>
                      <StatusBadge status={order.status} />
                      <span className="text-xs text-ink-muted">
                        {t.production.customerLabel}{' '}
                        <strong className="text-ink">{customer?.full_name}</strong>
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-olive">
                      {t.production.quoteLabel} #Q-{order.quotation_id}
                    </span>
                  </div>

                  <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-6 space-y-4">
                      <div className="flex flex-col sm:flex-row gap-4">
                        <div className="w-full sm:w-40 h-36 rounded-2xl bg-cream/70 border border-cream-dark/60 flex items-center justify-center p-2 shrink-0">
                          {product && displayProduct && (
                            <FurnitureSvg
                              svgType={product.svgType}
                              name={displayProduct.name}
                              selectedOptions={options}
                            />
                          )}
                        </div>
                        <div className="space-y-2">
                          <h2 className="text-xl font-bold text-ink">{displayProduct?.name}</h2>
                          <p className="text-xs font-bold uppercase tracking-wider text-olive">
                            {t.production.verifyChecklist}
                          </p>
                          <ul className="space-y-1.5 text-xs">
                            {options.map((opt) => (
                              <li
                                key={opt.option_id}
                                className="flex items-center gap-2 bg-canvas border border-cream-dark px-3 py-1.5 rounded-xl"
                              >
                                <CheckCircle2
                                  className="w-3.5 h-3.5 text-olive shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="font-bold text-ink">
                                  {translateOptionGroup(opt.option_group).title}:
                                </span>
                                <span className="text-ink">{translateOption(opt.option_value)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {pastInspections.length > 0 && (
                        <div className="bg-canvas rounded-2xl p-4 border border-cream-dark space-y-2">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                            {t.production.prevInspections} ({pastInspections.length})
                          </h3>
                          {pastInspections.map((insp) => (
                            <div key={insp.inspection_id} className="text-xs flex items-start gap-2">
                              <StatusBadge status={insp.result} />
                              <div>
                                <span className="text-ink-muted block">
                                  {formatDateTime(insp.inspected_at, lang)}
                                </span>
                                <p className="text-ink font-medium">{insp.notes}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-6 bg-canvas rounded-2xl p-5 border border-cream-dark space-y-4">
                      <h3 className="text-sm font-bold text-ink">{t.production.recordQcTitle}</h3>
                      <div className="geppetto-field">
                        <label
                          htmlFor={`qc-notes-${order.order_id}`}
                          className="block text-xs font-bold text-ink mb-1"
                        >
                          {t.production.qcNotesLabel}
                        </label>
                        <textarea
                          id={`qc-notes-${order.order_id}`}
                          rows={3}
                          placeholder={t.production.qcNotesPlaceholder}
                          value={qcNotes[order.order_id] ?? ''}
                          onChange={(e) =>
                            setQcNotes((prev) => ({ ...prev, [order.order_id]: e.target.value }))
                          }
                          className="w-full bg-white border border-cream-dark rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-olive"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3">
                        <button
                          type="button"
                          disabled={isBusy || !canQcAct}
                          onClick={() => void handleInspect(order.order_id, 'PASS')}
                          className="flex-1 inline-flex items-center justify-center gap-2 bg-olive hover:bg-olive-hover disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm py-3 px-4 rounded-2xl transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          {t.production.submitPass}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || !canQcAct}
                          onClick={() => void handleInspect(order.order_id, 'FAIL')}
                          className="flex-1 inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm py-3 px-4 rounded-2xl transition-colors"
                        >
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          {t.production.submitFail}
                        </button>
                      </div>

                      {qcRelease.allowed && (
                        <div className="bg-olive-light border border-olive/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="text-xs text-olive font-semibold">
                            {t.production.qcPassUnlocked}
                          </div>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTransition(order.order_id, 'READY_FOR_DELIVERY')}
                            className="inline-flex items-center justify-center gap-2 bg-olive hover:bg-olive-hover disabled:opacity-60 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shrink-0"
                          >
                            <PackageCheck className="w-4 h-4" aria-hidden="true" />
                            {t.production.moveReadyBtn}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        /* PRODUCTION MANAGER VIEW */
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {(
              [
                'ALL',
                'CONFIRMED',
                'IN_PRODUCTION',
                'QUALITY_CHECK',
                'READY_FOR_DELIVERY',
                'DISPATCHED',
                'DELIVERED',
                'CANCELLED',
              ] as const
            ).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  statusFilter === status
                    ? 'bg-olive text-white shadow-xs'
                    : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
                }`}
              >
                {status === 'ALL'
                  ? `${t.production.allOrdersTab} (${db.orders.length})`
                  : translateStatus(status)}
              </button>
            ))}
          </div>

          {activeOrders.length === 0 ? (
            <div className="bg-white rounded-3xl border border-cream-dark p-10 text-center shadow-card text-sm text-ink-muted">
              {t.common.emptyTable}
            </div>
          ) : (
            <div className="space-y-5">
              {activeOrders.map((order) => {
                const quote = db.quotations.find((q) => q.quotation_id === order.quotation_id);
                if (!quote) return null;
                const customer = db.customers.find((c) => c.customer_id === order.customer_id);
                const { product, pricing } = getQuotationDetails(quote);
                const displayProduct = product ? translateProduct(product) : undefined;
                const financials = calculateOrderFinancials(order, pricing, db.payments);
                const bomRows = db.productMaterials.filter(
                  (pm) => pm.product_id === quote.product_id
                );
                const readiness = evaluateProductionReadiness(
                  order,
                  financials,
                  bomRows,
                  db.materials
                );
                const qcCheck = canMoveToReadyForDelivery(
                  order,
                  db.qualityInspections,
                  db.orderStatusHistory
                );
                const dispatchCheck = canDispatchOrder(order, financials);
                const alertMessage = blockAlerts[order.order_id];
                const isBusy = busyOrderId === order.order_id;

                const localizedGateReason =
                  order.status === 'CONFIRMED' && !readiness.canStart
                    ? !readiness.depositOk
                      ? t.production.gateDepositMsg
                      : t.production.bomShortage
                    : order.status === 'QUALITY_CHECK' && !qcCheck.allowed
                      ? t.production.gateQcMsg
                      : order.status === 'READY_FOR_DELIVERY' && !dispatchCheck.allowed
                        ? t.production.gateBalanceMsg
                        : null;

                return (
                  <article
                    key={order.order_id}
                    className="bg-white rounded-3xl border border-cream-dark shadow-card overflow-hidden"
                  >
                    <div className="px-6 py-4 bg-cream/65 border-b border-cream-dark flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-mono text-base font-extrabold text-ink">
                          #{order.order_id}
                        </span>
                        <StatusBadge status={order.status} />
                        <span className="text-sm font-bold text-ink">{displayProduct?.name}</span>
                        <span className="text-xs text-ink-muted">• {customer?.full_name}</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`font-bold px-2.5 py-1 rounded-full border ${
                            financials.isDepositSatisfied
                              ? 'bg-olive-light text-olive border-olive/30'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {t.production.depositTag}{' '}
                          {financials.isDepositSatisfied
                            ? t.production.depositPaid
                            : t.production.depositUnpaid}
                        </span>
                        <span
                          className={`font-bold px-2.5 py-1 rounded-full border ${
                            financials.isFullyPaid
                              ? 'bg-olive-light text-olive border-olive/30'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {t.production.balanceTag}{' '}
                          {formatCurrency(financials.remainingBalance, lang)}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 space-y-4">
                      {alertMessage && (
                        <div
                          role="alert"
                          className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3 text-xs sm:text-sm text-rose-900"
                        >
                          <AlertOctagon
                            className="w-5 h-5 text-rose-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-bold">{t.production.transitionBlocked}</p>
                            <p className="mt-0.5">{alertMessage}</p>
                          </div>
                        </div>
                      )}

                      {/* Bill of Materials Check */}
                      <div className="bg-canvas rounded-2xl p-4 border border-cream-dark">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
                            {t.production.bomTitle}
                          </h2>
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                              readiness.bomOk
                                ? 'bg-olive-light text-olive'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {readiness.bomOk ? t.production.bomOk : t.production.bomShortage}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {readiness.materialChecks.map((row) => (
                            <div
                              key={row.material.material_id}
                              className={`p-3 rounded-xl border text-xs ${
                                row.status === 'SHORTAGE'
                                  ? 'bg-rose-50/70 border-rose-200'
                                  : row.status === 'COVERED_BY_RESTOCK'
                                    ? 'bg-amber-50/70 border-amber-200'
                                    : 'bg-white border-cream-dark'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-ink">
                                  {translateMaterial(row.material.name)}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    row.status === 'IN_STOCK'
                                      ? 'bg-olive-light text-olive'
                                      : row.status === 'COVERED_BY_RESTOCK'
                                        ? 'bg-amber-100 text-amber-900'
                                        : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {row.status === 'IN_STOCK'
                                    ? t.production.statusInStock
                                    : row.status === 'COVERED_BY_RESTOCK'
                                      ? t.production.statusCoveredByRestock
                                      : t.production.statusShortage}
                                </span>
                              </div>
                              <p className="text-ink-muted mt-1">
                                {t.production.requiredQty}{' '}
                                <strong className="text-ink">{row.qtyRequired}</strong> •{' '}
                                {t.production.onHandQty}{' '}
                                <strong className="text-ink">{row.qtyOnHand}</strong>{' '}
                                {translateUnit(row.material.unit)}
                              </p>
                              {row.material.restock_date && row.material.restock_qty ? (
                                <p className="text-olive font-medium mt-0.5">
                                  {t.production.restockInfo} +{row.material.restock_qty}{' '}
                                  {t.production.restockOn} {row.material.restock_date}
                                </p>
                              ) : (
                                row.status === 'SHORTAGE' && (
                                  <p className="text-rose-700 font-semibold mt-0.5">
                                    {t.production.noRestock}
                                  </p>
                                )
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Stage Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="text-xs text-ink-muted">
                          {localizedGateReason && (
                            <span className="text-rose-700 font-semibold">{localizedGateReason}</span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2.5">
                          {!canProdAct && (
                            <span className="inline-flex items-center gap-1.5 bg-cream text-ink-muted text-xs font-semibold px-3 py-2 rounded-xl border border-cream-dark">
                              {lang === 'tr' ? 'Üretim Yöneticisi Yetkisi Gerekir' : 'Production Manager Only'}
                            </span>
                          )}
                          {canProdAct && order.status === 'CONFIRMED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTransition(order.order_id, 'IN_PRODUCTION')}
                              className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors ${
                                readiness.canStart
                                  ? 'bg-olive hover:bg-olive-hover text-white'
                                  : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                              }`}
                            >
                              <Hammer className="w-4 h-4" aria-hidden="true" />
                              {t.production.moveProductionBtn}
                            </button>
                          )}

                          {canProdAct && order.status === 'IN_PRODUCTION' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTransition(order.order_id, 'QUALITY_CHECK')}
                              className="inline-flex items-center gap-2 bg-olive hover:bg-olive-hover text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors"
                            >
                              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                              {t.production.sendQcBtn}
                            </button>
                          )}

                          {canProdAct && order.status === 'QUALITY_CHECK' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleTransition(order.order_id, 'READY_FOR_DELIVERY')
                              }
                              className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors ${
                                qcCheck.allowed
                                  ? 'bg-olive hover:bg-olive-hover text-white'
                                  : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                              }`}
                            >
                              <PackageCheck className="w-4 h-4" aria-hidden="true" />
                              {t.production.moveReadyFullBtn}
                            </button>
                          )}

                          {canProdAct && order.status === 'READY_FOR_DELIVERY' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTransition(order.order_id, 'DISPATCHED')}
                              className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors ${
                                dispatchCheck.allowed
                                  ? 'bg-olive hover:bg-olive-hover text-white'
                                  : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                              }`}
                            >
                              <Truck className="w-4 h-4" aria-hidden="true" />
                              {t.production.dispatchBtn}
                            </button>
                          )}

                          {canProdAct && order.status === 'DISPATCHED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTransition(order.order_id, 'DELIVERED')}
                              className="inline-flex items-center gap-2 bg-olive hover:bg-olive-hover text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors"
                            >
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              {t.production.confirmDeliveredBtn}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
