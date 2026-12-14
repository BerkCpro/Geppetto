import React, { useMemo, useState } from 'react';
import { DollarSign, FileCheck2, GitBranch, Lock, Receipt, RotateCcw } from 'lucide-react';
import { ModalDialog } from '../components/ui/ModalDialog';
import { ResponsiveTable } from '../components/ui/ResponsiveTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import { CustomizationOption, OPTION_GROUPS, OptionGroup, Quotation } from '../types/schema';
import { calculateOrderFinancials, calculateQuotationPricing } from '../utils/businessRules';
import { formatCurrency, formatDateTime, formatExtraCost } from '../utils/format';

type TabKey = 'QUOTATIONS' | 'ORDERS_REFUNDS' | 'PAYMENTS';

export const Screen5AccountantDashboard: React.FC = () => {
  const { lang, t, translateProduct, translateOption, translateOptionGroup } = useI18n();
  const { db, activeStaff, getQuotationDetails, createDesignRevision, issueRefund, issueInvoice } = useGeppetto();
  const canAccountantAct = activeStaff?.role === 'ADMIN' || activeStaff?.role === 'ACCOUNTANT';

  const [activeTab, setActiveTab] = useState<TabKey>('QUOTATIONS');
  const [submitting, setSubmitting] = useState(false);

  // Design Revision modal state
  const [revisingQuote, setRevisingQuote] = useState<Quotation | null>(null);
  const [revOptionIds, setRevOptionIds] = useState<Set<number>>(new Set());
  const [revDeliveryFee, setRevDeliveryFee] = useState<string>('0');

  // Refund modal state
  const [refundOrderId, setRefundOrderId] = useState<number | null>(null);
  const [refundAmount, setRefundAmount] = useState<string>('0');
  const [refundNote, setRefundNote] = useState<string>('');

  const kpis = useMemo(() => {
    const depositsCollected = db.payments
      .filter((p) => p.payment_type === 'DEPOSIT')
      .reduce((s, p) => s + p.amount, 0);
    const balancesCollected = db.payments
      .filter((p) => p.payment_type === 'BALANCE')
      .reduce((s, p) => s + p.amount, 0);
    const refundsIssued = db.payments
      .filter((p) => p.payment_type === 'REFUND')
      .reduce((s, p) => s + p.amount, 0);
    const netRevenue = Math.round((depositsCollected + balancesCollected - refundsIssued) * 100) / 100;
    return {
      depositsCollected: Math.round(depositsCollected * 100) / 100,
      balancesCollected: Math.round(balancesCollected * 100) / 100,
      refundsIssued: Math.round(refundsIssued * 100) / 100,
      netRevenue,
    };
  }, [db.payments]);

  const openRevisionModal = (q: Quotation) => {
    const { options } = getQuotationDetails(q);
    setRevisingQuote(q);
    setRevOptionIds(new Set(options.map((o) => o.option_id)));
    setRevDeliveryFee(q.delivery_fee.toFixed(2));
  };

  const toggleRevisionOption = (opt: CustomizationOption, allProductOpts: CustomizationOption[]) => {
    setRevOptionIds((prev) => {
      const next = new Set(prev);
      if (opt.option_group === 'OTHER') {
        if (next.has(opt.option_id)) next.delete(opt.option_id);
        else next.add(opt.option_id);
      } else {
        const wasSelected = next.has(opt.option_id);
        allProductOpts
          .filter((o) => o.option_group === opt.option_group)
          .forEach((o) => next.delete(o.option_id));
        if (!wasSelected) next.add(opt.option_id);
      }
      return next;
    });
  };

  const handleSaveRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisingQuote) return;
    setSubmitting(true);
    const res = await createDesignRevision({
      sourceQuotationId: revisingQuote.quotation_id,
      optionIds: Array.from(revOptionIds),
      deliveryFee: Number(revDeliveryFee),
    });
    setSubmitting(false);
    if (res.ok) {
      setRevisingQuote(null);
    }
  };

  const openRefundModal = (orderId: number, maxRefundable: number) => {
    setRefundOrderId(orderId);
    setRefundAmount(maxRefundable.toFixed(2));
    setRefundNote(t.accountant.refundDefaultNote);
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (refundOrderId === null) return;
    setSubmitting(true);
    const res = await issueRefund(refundOrderId, Number(refundAmount), refundNote);
    setSubmitting(false);
    if (res.ok) {
      setRefundOrderId(null);
    }
  };

  const revisingProduct = revisingQuote
    ? db.products.find((p) => p.product_id === revisingQuote.product_id)
    : undefined;
  const displayRevisingProduct = revisingProduct ? translateProduct(revisingProduct) : undefined;
  const revisingProductOptions = revisingQuote
    ? db.customizationOptions.filter((o) => o.product_id === revisingQuote.product_id)
    : [];
  const revisingOldDetails = revisingQuote ? getQuotationDetails(revisingQuote) : null;
  const revisingNewPricing = revisingProduct
    ? calculateQuotationPricing(
        revisingProduct.base_price,
        revisingProductOptions.filter((o) => revOptionIds.has(o.option_id)),
        Math.max(0, Number(revDeliveryFee) || 0)
      )
    : null;

  const refundTargetOrder = refundOrderId
    ? db.orders.find((o) => o.order_id === refundOrderId)
    : undefined;
  const refundTargetQuote = refundTargetOrder
    ? db.quotations.find((q) => q.quotation_id === refundTargetOrder.quotation_id)
    : undefined;
  const refundTargetFinancials =
    refundTargetOrder && refundTargetQuote
      ? calculateOrderFinancials(
          refundTargetOrder,
          getQuotationDetails(refundTargetQuote).pricing,
          db.payments
        )
      : null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-olive">
          {t.accountant.eyebrow}
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
          {t.accountant.title}
        </h1>
        <p className="text-sm text-ink-muted mt-1">{t.accountant.subtitle}</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-cream-dark shadow-card">
          <div className="flex items-center justify-between text-ink-muted text-xs font-bold uppercase tracking-wider">
            <span>{t.accountant.kpiDeposits}</span>
            <DollarSign className="w-4 h-4 text-olive" aria-hidden="true" />
          </div>
          <p className="text-2xl font-extrabold text-ink mt-2">
            {formatCurrency(kpis.depositsCollected, lang)}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-cream-dark shadow-card">
          <div className="flex items-center justify-between text-ink-muted text-xs font-bold uppercase tracking-wider">
            <span>{t.accountant.kpiBalances}</span>
            <Receipt className="w-4 h-4 text-olive" aria-hidden="true" />
          </div>
          <p className="text-2xl font-extrabold text-ink mt-2">
            {formatCurrency(kpis.balancesCollected, lang)}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-cream-dark shadow-card">
          <div className="flex items-center justify-between text-ink-muted text-xs font-bold uppercase tracking-wider">
            <span>{t.accountant.kpiRefunds}</span>
            <RotateCcw className="w-4 h-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700 mt-2">
            {formatCurrency(kpis.refundsIssued, lang)}
          </p>
        </div>

        <div className="bg-olive text-white rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between text-white/80 text-xs font-bold uppercase tracking-wider">
            <span>{t.accountant.kpiNetCash}</span>
            <GitBranch className="w-4 h-4 text-wood-oak" aria-hidden="true" />
          </div>
          <p className="text-2xl font-extrabold mt-2">{formatCurrency(kpis.netRevenue, lang)}</p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'QUOTATIONS', label: `${t.accountant.tabQuotations} (${db.quotations.length})` },
            { key: 'ORDERS_REFUNDS', label: `${t.accountant.tabOrdersRefunds} (${db.orders.length})` },
            { key: 'PAYMENTS', label: `${t.accountant.tabPayments} (${db.payments.length})` },
          ] as { key: TabKey; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
              activeTab === tab.key
                ? 'bg-olive text-white shadow-xs'
                : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Quotations & Design Revisions */}
      {activeTab === 'QUOTATIONS' && (
        <ResponsiveTable
          caption={t.accountant.tabQuotations}
          captionId="acct-quotes-caption"
          headers={[
            t.accountant.colQuotation,
            t.accountant.colCustomer,
            t.accountant.colProductOptions,
            t.accountant.colDelivery,
            t.accountant.colTotalDeposit,
            t.accountant.colStatusLineage,
            t.accountant.colActions,
          ]}
          isEmpty={db.quotations.length === 0}
        >
          {[...db.quotations]
            .sort((a, b) => b.quotation_id - a.quotation_id)
            .map((q) => {
              const customer = db.customers.find((c) => c.customer_id === q.customer_id);
              const { product, options, pricing } = getQuotationDetails(q);
              const displayProduct = product ? translateProduct(product) : undefined;
              const canRevise = q.status === 'ISSUED' || q.status === 'ACCEPTED';

              return (
                <tr key={q.quotation_id} className="hover:bg-canvas/70">
                  <th
                    scope="row"
                    className="px-4 py-3.5 font-mono font-bold text-ink whitespace-nowrap"
                  >
                    #Q-{q.quotation_id}
                  </th>
                  <td data-label={t.accountant.colCustomer} className="px-4 py-3.5">
                    <span className="font-semibold text-ink block">{customer?.full_name}</span>
                    <span className="text-xs text-ink-muted">#{q.customer_id}</span>
                  </td>
                  <td data-label={t.accountant.colProductOptions} className="px-4 py-3.5 max-w-xs">
                    <span className="font-semibold text-ink block">{displayProduct?.name}</span>
                    <span className="text-xs text-ink-muted">
                      {options.map((o) => translateOption(o.option_value)).join(', ') ||
                        t.accountant.standardLabel}
                    </span>
                  </td>
                  <td
                    data-label={t.accountant.colDelivery}
                    className="px-4 py-3.5 font-medium whitespace-nowrap"
                  >
                    {formatCurrency(pricing.deliveryFee, lang)}
                  </td>
                  <td data-label={t.accountant.colTotalDeposit} className="px-4 py-3.5 whitespace-nowrap">
                    <span className="font-bold text-ink block">
                      {formatCurrency(pricing.totalAmount, lang)}
                    </span>
                    <span className="text-xs text-olive font-semibold">
                      30%: {formatCurrency(pricing.requiredDeposit, lang)}
                    </span>
                  </td>
                  <td data-label={t.accountant.colStatusLineage} className="px-4 py-3.5">
                    <div className="flex flex-col items-end sm:items-start gap-1">
                      <StatusBadge status={q.status} />
                      {q.revision_of && (
                        <span className="text-[11px] font-semibold text-wood-walnut">
                          {t.accountant.revisionOfPrefix} #Q-{q.revision_of}
                        </span>
                      )}
                    </div>
                  </td>
                  <td data-label={t.accountant.colActions} className="px-4 py-3.5 whitespace-nowrap">
                    {canRevise ? (
                      canAccountantAct ? (
                        <button
                          type="button"
                          onClick={() => openRevisionModal(q)}
                          className="inline-flex items-center gap-1.5 bg-olive hover:bg-olive-hover text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
                        >
                          <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.accountant.createRevisionBtn}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-cream text-ink-muted text-xs font-semibold px-3 py-1.5 rounded-xl border border-cream-dark">
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          {lang === 'tr' ? 'Muhasebe Yetkisi' : 'Accountant Only'}
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-ink-muted italic">
                        {t.accountant.supersededLabel}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
        </ResponsiveTable>
      )}

      {/* Tab 2: Orders & Refunds */}
      {activeTab === 'ORDERS_REFUNDS' && (
        <ResponsiveTable
          caption={t.accountant.tabOrdersRefunds}
          captionId="acct-orders-caption"
          headers={[
            t.accountant.colOrder,
            t.accountant.colCustomer,
            t.accountant.colStatus,
            t.accountant.colTotalPrice,
            t.accountant.colGrossPaid,
            t.accountant.colRefunded,
            t.accountant.colBalanceRefundable,
            lang === 'tr' ? 'Fatura (Boşluksuz)' : 'Invoice (Gapless)',
            t.accountant.colRefundAction,
          ]}
          isEmpty={db.orders.length === 0}
        >
          {[...db.orders]
            .sort((a, b) => b.order_id - a.order_id)
            .map((order) => {
              const customer = db.customers.find((c) => c.customer_id === order.customer_id);
              const quote = db.quotations.find((q) => q.quotation_id === order.quotation_id);
              if (!quote) return null;
              const { pricing } = getQuotationDetails(quote);
              const fin = calculateOrderFinancials(order, pricing, db.payments);
              let maxPolicyRefund = fin.refundableAmount;
              let refundPercent = 100;
              if (order.status === 'CANCELLED' && db.refundPolicies && db.refundPolicies.length > 0) {
                const cancelHist = [...db.orderStatusHistory]
                  .filter((h) => h.order_id === order.order_id && (h.to_status ?? h.status) === 'CANCELLED')
                  .sort((a, b) => b.history_id - a.history_id)[0];
                const fromStatus = cancelHist?.from_status;
                if (fromStatus) {
                  const matchedPolicy = [...db.refundPolicies]
                    .filter(
                      (pol) =>
                        pol.from_status === fromStatus &&
                        new Date(pol.effective_from).getTime() <=
                          new Date(cancelHist.changed_at).getTime()
                    )
                    .sort(
                      (a, b) =>
                        new Date(b.effective_from).getTime() - new Date(a.effective_from).getTime()
                    )[0];
                  if (matchedPolicy) {
                    refundPercent = matchedPolicy.refund_percent;
                    maxPolicyRefund = Math.max(
                      0,
                      Math.round(((fin.grossPaid * refundPercent) / 100 - fin.refundTotal) * 100) / 100
                    );
                  }
                }
              }

              return (
                <tr key={order.order_id} className="hover:bg-canvas/70">
                  <th
                    scope="row"
                    className="px-4 py-3.5 font-mono font-bold text-ink whitespace-nowrap"
                  >
                    #{order.order_id}
                    <span className="block text-[11px] font-normal text-ink-muted">
                      #Q-{order.quotation_id}
                    </span>
                  </th>
                  <td data-label={t.accountant.colCustomer} className="px-4 py-3.5 font-medium text-ink">
                    {customer?.full_name}
                  </td>
                  <td data-label={t.accountant.colStatus} className="px-4 py-3.5">
                    <StatusBadge status={order.status} />
                  </td>
                  <td
                    data-label={t.accountant.colTotalPrice}
                    className="px-4 py-3.5 font-semibold whitespace-nowrap"
                  >
                    {formatCurrency(fin.totalPrice, lang)}
                  </td>
                  <td
                    data-label={t.accountant.colGrossPaid}
                    className="px-4 py-3.5 text-olive font-bold whitespace-nowrap"
                  >
                    {formatCurrency(fin.grossPaid, lang)}
                  </td>
                  <td
                    data-label={t.accountant.colRefunded}
                    className="px-4 py-3.5 text-rose-700 font-semibold whitespace-nowrap"
                  >
                    {formatCurrency(fin.refundTotal, lang)}
                  </td>
                  <td data-label={t.accountant.colBalanceRefundable} className="px-4 py-3.5 whitespace-nowrap">
                    {order.status === 'CANCELLED' ? (
                      <span className="text-xs font-bold text-amber-800">
                        {t.accountant.refundableLabel}{' '}
                        {formatCurrency(maxPolicyRefund, lang)} ({refundPercent}%)
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-ink">
                        {t.accountant.dueLabel} {formatCurrency(fin.remainingBalance, lang)}
                      </span>
                    )}
                  </td>
                  <td data-label={lang === 'tr' ? 'Fatura' : 'Invoice'} className="px-4 py-3.5 whitespace-nowrap">
                    {(() => {
                      const doc = (db.issuedDocuments ?? []).find((d) => d.order_id === order.order_id);
                      if (doc) {
                        const code = `INV-${doc.doc_year}-${String(doc.doc_number).padStart(4, '0')}`;
                        return (
                          <span className="inline-flex items-center gap-1 bg-olive-light text-olive border border-olive/30 text-xs font-mono font-bold px-2.5 py-1 rounded-full">
                            <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {code}
                          </span>
                        );
                      }
                      if (order.status === 'CANCELLED') {
                        return <span className="text-xs text-ink-muted">—</span>;
                      }
                      return (
                        <button
                          type="button"
                          disabled={!canAccountantAct || submitting}
                          onClick={async () => {
                            setSubmitting(true);
                            await issueInvoice(order.order_id);
                            setSubmitting(false);
                          }}
                          className="inline-flex items-center gap-1 bg-cream hover:bg-olive hover:text-white disabled:opacity-50 text-ink text-xs font-semibold px-3 py-1.5 rounded-xl border border-cream-dark transition-colors"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {lang === 'tr' ? 'Fatura Kes' : 'Issue Invoice'}
                        </button>
                      );
                    })()}
                  </td>
                  <td data-label={t.accountant.colRefundAction} className="px-4 py-3.5 whitespace-nowrap">
                    {order.status === 'CANCELLED' && maxPolicyRefund > 0 ? (
                      canAccountantAct ? (
                        <button
                          type="button"
                          onClick={() => openRefundModal(order.order_id, maxPolicyRefund)}
                          className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.accountant.issueRefundBtn}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-cream text-ink-muted text-xs font-semibold px-3 py-1.5 rounded-xl border border-cream-dark">
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          {lang === 'tr' ? 'Muhasebe Yetkisi' : 'Accountant Only'}
                        </span>
                      )
                    ) : order.status === 'CANCELLED' ? (
                      <span className="text-xs font-semibold text-olive">
                        {t.accountant.refundSettled}
                      </span>
                    ) : (
                      <span className="text-xs text-ink-muted">{t.accountant.activeOrder}</span>
                    )}
                  </td>
                </tr>
              );
            })}
        </ResponsiveTable>
      )}

      {/* Tab 3: Payments Ledger */}
      {activeTab === 'PAYMENTS' && (
        <ResponsiveTable
          caption={t.accountant.tabPayments}
          captionId="acct-payments-caption"
          headers={[
            t.accountant.colPaymentId,
            t.accountant.colOrderId,
            t.accountant.colType,
            t.accountant.colAmount,
            t.accountant.colTimestamp,
            t.accountant.colReference,
          ]}
          isEmpty={db.payments.length === 0}
        >
          {[...db.payments]
            .sort((a, b) => b.payment_id - a.payment_id)
            .map((p) => (
              <tr key={p.payment_id} className="hover:bg-canvas/70">
                <th
                  scope="row"
                  className="px-4 py-3.5 font-mono font-bold text-ink whitespace-nowrap"
                >
                  #P-{p.payment_id}
                </th>
                <td
                  data-label={t.accountant.colOrderId}
                  className="px-4 py-3.5 font-mono font-semibold text-ink"
                >
                  #{p.order_id}
                </td>
                <td data-label={t.accountant.colType} className="px-4 py-3.5">
                  <StatusBadge status={p.payment_type} />
                </td>
                <td
                  data-label={t.accountant.colAmount}
                  className={`px-4 py-3.5 font-extrabold whitespace-nowrap ${
                    p.payment_type === 'REFUND' ? 'text-rose-700' : 'text-olive'
                  }`}
                >
                  {p.payment_type === 'REFUND' ? '−' : '+'}
                  {formatCurrency(p.amount, lang)}
                </td>
                <td
                  data-label={t.accountant.colTimestamp}
                  className="px-4 py-3.5 text-xs text-ink-muted whitespace-nowrap"
                >
                  {formatDateTime(p.paid_at, lang)}
                </td>
                <td data-label={t.accountant.colReference} className="px-4 py-3.5 text-xs text-ink-muted">
                  {p.reference_note ?? '—'}
                </td>
              </tr>
            ))}
        </ResponsiveTable>
      )}

      {/* Design Revision Modal */}
      <ModalDialog
        open={Boolean(revisingQuote)}
        onClose={() => setRevisingQuote(null)}
        title={
          revisingQuote
            ? `${t.accountant.revisionModalTitle} #Q-${revisingQuote.quotation_id}`
            : t.accountant.revisionModalBadge
        }
        badge={t.accountant.revisionModalBadge}
        maxWidthClass="max-w-3xl"
      >
        {revisingQuote && revisingProduct && displayRevisingProduct && revisingOldDetails && revisingNewPricing && (
          <form onSubmit={(e) => void handleSaveRevision(e)} className="p-6 space-y-6 bg-white">
            <div className="bg-cream/70 border border-cream-dark rounded-2xl p-4 text-xs space-y-1">
              <p className="font-bold text-ink">
                {t.accountant.revisionProductLine} {displayRevisingProduct.name} (
                {t.accountant.revisionBaseLabel}{' '}
                {formatCurrency(revisingProduct.base_price, lang)})
              </p>
              <p className="text-ink-muted">{t.accountant.revisionHelp}</p>
            </div>

            <div className="space-y-4">
              {OPTION_GROUPS.map((group: OptionGroup) => {
                const opts = revisingProductOptions.filter((o) => o.option_group === group);
                if (opts.length === 0) return null;
                return (
                  <div key={group}>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-olive mb-2">
                      {translateOptionGroup(group).title}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {opts.map((opt) => {
                        const selected = revOptionIds.has(opt.option_id);
                        return (
                          <button
                            key={opt.option_id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleRevisionOption(opt, revisingProductOptions)}
                            className={`flex items-center justify-between p-3 rounded-xl border text-left text-xs transition-all ${
                              selected
                                ? 'border-olive bg-olive-light font-semibold text-ink'
                                : 'border-cream-dark bg-canvas text-ink-muted hover:border-wood-oak'
                            }`}
                          >
                            <span>{translateOption(opt.option_value)}</span>
                            <span className="font-bold text-olive">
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

            <div className="geppetto-field max-w-xs">
              <label htmlFor="rev-delivery-fee" className="block text-xs font-bold text-ink mb-1">
                {t.accountant.revisedDeliveryLabel}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="rev-delivery-fee"
                type="number"
                step="0.01"
                min="0"
                required
                value={revDeliveryFee}
                onChange={(e) => setRevDeliveryFee(e.target.value)}
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-canvas rounded-2xl p-4 border border-cream-dark text-xs">
              <div>
                <p className="font-bold text-ink-muted">
                  {t.accountant.prevQuote} (#Q-{revisingQuote.quotation_id})
                </p>
                <p className="text-base font-bold text-ink line-through mt-0.5">
                  {formatCurrency(revisingOldDetails.pricing.totalAmount, lang)}
                </p>
                <p className="text-ink-muted">
                  {t.accountant.deposit30}{' '}
                  {formatCurrency(revisingOldDetails.pricing.requiredDeposit, lang)}
                </p>
              </div>
              <div>
                <p className="font-bold text-olive">{t.accountant.newQuote}</p>
                <p className="text-base font-extrabold text-olive mt-0.5">
                  {formatCurrency(revisingNewPricing.totalAmount, lang)}
                </p>
                <p className="text-olive font-semibold">
                  {t.accountant.deposit30}{' '}
                  {formatCurrency(revisingNewPricing.requiredDeposit, lang)}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-cream-dark">
              <button
                type="button"
                onClick={() => setRevisingQuote(null)}
                className="px-5 py-2.5 rounded-xl bg-cream hover:bg-cream-dark text-ink text-sm font-semibold transition-colors"
              >
                {t.accountant.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-olive hover:bg-olive-hover disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {submitting ? t.common.saving : t.accountant.saveRevisionBtn}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Issue Refund Modal */}
      <ModalDialog
        open={refundOrderId !== null}
        onClose={() => setRefundOrderId(null)}
        title={
          refundOrderId
            ? `${t.accountant.refundModalTitle} #${refundOrderId}`
            : t.accountant.refundModalBadge
        }
        badge={t.accountant.refundModalBadge}
        maxWidthClass="max-w-lg"
      >
        {refundOrderId !== null && refundTargetFinancials && (
          <form onSubmit={(e) => void handleConfirmRefund(e)} className="p-6 space-y-4 bg-white">
            <div className="bg-cream/70 border border-cream-dark rounded-2xl p-4 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-ink-muted">{t.accountant.grossCollected}</span>
                <span className="font-bold text-ink">
                  {formatCurrency(refundTargetFinancials.grossPaid, lang)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">{t.accountant.prevRefunded}</span>
                <span className="font-bold text-rose-700">
                  {formatCurrency(refundTargetFinancials.refundTotal, lang)}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-cream-dark">
                <span className="font-bold text-ink">{t.accountant.maxRefundable}</span>
                <span className="font-extrabold text-olive">
                  {formatCurrency(refundTargetFinancials.refundableAmount, lang)}
                </span>
              </div>
            </div>

            <div className="geppetto-field">
              <label htmlFor="refund-amount" className="block text-xs font-bold text-ink mb-1">
                {t.accountant.refundAmountLabel}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="refund-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={refundTargetFinancials.refundableAmount}
                required
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full min-h-[46px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="geppetto-field">
              <label htmlFor="refund-note" className="block text-xs font-bold text-ink mb-1">
                {t.accountant.refundNoteLabel}
              </label>
              <input
                id="refund-note"
                type="text"
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                className="w-full min-h-[46px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-cream-dark">
              <button
                type="button"
                onClick={() => setRefundOrderId(null)}
                className="px-5 py-2.5 rounded-xl bg-cream hover:bg-cream-dark text-ink text-sm font-semibold"
              >
                {t.accountant.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold"
              >
                {submitting ? t.common.saving : t.accountant.submitRefundBtn}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </section>
  );
};
