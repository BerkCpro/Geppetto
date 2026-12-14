import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  GitBranch,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { FurnitureSvg } from '../components/furniture/FurnitureSvg';
import { LockedTooltipButton } from '../components/ui/LockedTooltipButton';
import { ModalDialog } from '../components/ui/ModalDialog';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import { ORDER_LIFECYCLE_STEPS, PaymentMethod } from '../types/schema';
import {
  calculateOrderFinancials,
  canAcceptQuotation,
  canCancelOrder,
  getCustomerOrders,
} from '../utils/businessRules';
import { formatCountdown, formatCurrency, formatDateTime, formatExtraCost } from '../utils/format';

type CartFilter = 'ALL' | 'PENDING' | 'ORDERS';

interface CheckoutTarget {
  orderId: number;
  paymentType: 'DEPOSIT' | 'BALANCE';
  amount: number;
}

export const Screen3Cart: React.FC = () => {
  const {
    lang,
    t,
    translateProduct,
    translateOption,
    translateCategory,
    translateOptionGroup,
    translateStatus,
    translateRole,
    translateError,
  } = useI18n();

  const {
    db,
    activeCustomer,
    acceptQuotation,
    getQuotationDetails,
    recordCustomerPayment,
    cancelOrder,
    setScreen,
    showToast,
  } = useGeppetto();

  const [cartFilter, setCartFilter] = useState<CartFilter>('ALL');
  const [addresses, setAddresses] = useState<Record<number, string>>({});
  const [submittingQuoteId, setSubmittingQuoteId] = useState<number | null>(null);

  // Checkout Modal State
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CARD');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [senderName, setSenderName] = useState('');
  const [transferRef, setTransferRef] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [processingPayment, setProcessingPayment] = useState(false);

  // Cancel Order Confirmation Modal
  const [cancelTargetOrderId, setCancelTargetOrderId] = useState<number | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState(false);

  const pendingQuotations = useMemo(() => {
    if (!activeCustomer) return [];
    return db.quotations
      .filter(
        (q) =>
          q.customer_id === activeCustomer.customer_id &&
          !db.orders.some((o) => o.quotation_id === q.quotation_id)
      )
      .sort((a, b) => new Date(b.issued_at).getTime() - new Date(a.issued_at).getTime());
  }, [activeCustomer, db.orders, db.quotations]);

  const customerOrders = useMemo(() => {
    if (!activeCustomer) return [];
    return getCustomerOrders(db.orders, activeCustomer.customer_id).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [activeCustomer, db.orders]);

  if (!activeCustomer) {
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <div className="bg-white rounded-3xl border border-cream-dark p-8 shadow-card">
          <h1 className="text-2xl font-bold text-ink">{t.quotations.signInTitle}</h1>
          <p className="text-sm text-ink-muted mt-2">{t.quotations.signInDesc}</p>
          <button
            type="button"
            onClick={() => setScreen('AUTH_PROFILE')}
            className="mt-5 bg-olive hover:bg-olive-hover text-white font-semibold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {t.quotations.goToAccount}
          </button>
        </div>
      </section>
    );
  }

  const handleAccept = async (e: React.FormEvent, quotationId: number) => {
    e.preventDefault();
    const addr = addresses[quotationId] ?? activeCustomer.default_address ?? '';
    setSubmittingQuoteId(quotationId);
    await acceptQuotation(quotationId, addr);
    setSubmittingQuoteId(null);
  };

  const getLocalizedLockReason = (qStatus: string, expired: boolean, hasOrder: boolean) => {
    if (hasOrder) return translateError('QUOTATION_ALREADY_ORDERED');
    if (qStatus === 'SUPERSEDED') return translateError('QUOTATION_SUPERSEDED');
    if (qStatus === 'ACCEPTED') return translateError('QUOTATION_ALREADY_ACCEPTED');
    if (expired) return translateError('QUOTATION_EXPIRED');
    return '';
  };

  const openCheckoutModal = (target: CheckoutTarget) => {
    setCheckoutTarget(target);
    setPaymentMethod('CARD');
    setCardholderName(activeCustomer.full_name);
    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    setSenderName(activeCustomer.full_name);
    setTransferRef('');
    setCheckoutError(null);
  };

  const handleCardNumberInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    setCardNumber(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
  };

  const handleExpiryInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    } else {
      setCardExpiry(digits);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutTarget) return;
    setCheckoutError(null);

    let referenceNote = '';
    if (paymentMethod === 'CARD') {
      const digits = cardNumber.replace(/\s+/g, '');
      const expiryOk = /^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry);
      const cvcOk = /^\d{3,4}$/.test(cardCvc.trim());
      if (cardholderName.trim().length < 2 || digits.length !== 16 || !expiryOk || !cvcOk) {
        setCheckoutError(t.checkout.cardValidationError);
        return;
      }
      referenceNote = `**** ${digits.slice(-4)}`;
    } else {
      if (senderName.trim().length < 2) {
        setCheckoutError(t.checkout.bankValidationError);
        return;
      }
      referenceNote = transferRef.trim()
        ? `${senderName.trim()} (${transferRef.trim()})`
        : senderName.trim();
    }

    setProcessingPayment(true);
    const res = await recordCustomerPayment(checkoutTarget.orderId, checkoutTarget.paymentType, {
      paymentMethod,
      referenceNote,
    });
    setProcessingPayment(false);

    if (res.ok) {
      setCheckoutTarget(null);
    } else {
      setCheckoutError(res.message);
    }
  };

  const handleConfirmCancel = async () => {
    if (cancelTargetOrderId === null) return;
    setCancellingOrder(true);
    const res = await cancelOrder(cancelTargetOrderId);
    setCancellingOrder(false);
    if (res.ok) {
      setCancelTargetOrderId(null);
    }
  };

  const getLocalizedCancelReason = (status: string, optionsCount: number) => {
    if (status === 'CONFIRMED') return t.orders.cancelReasonConfirmed;
    if (status === 'IN_PRODUCTION') {
      return optionsCount <= 2 ? t.orders.cancelReasonInProd : t.orders.cancelReasonLockedCustom;
    }
    if (status === 'CANCELLED') return t.orders.cancelReasonAlreadyCancelled;
    return t.orders.cancelReasonStageLocked;
  };

  const hasAnyItem = pendingQuotations.length > 0 || customerOrders.length > 0;
  const showPending =
    (cartFilter === 'ALL' || cartFilter === 'PENDING') && pendingQuotations.length > 0;
  const showOrders =
    (cartFilter === 'ALL' || cartFilter === 'ORDERS') && customerOrders.length > 0;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-olive">
            {t.quotations.eyebrow}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
            {t.quotations.title}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {t.quotations.subtitlePrefix}{' '}
            <strong className="text-ink">{activeCustomer.full_name}</strong>.{' '}
            {t.quotations.subtitleSuffix}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setScreen('CATALOG')}
          className="self-start md:self-auto bg-olive hover:bg-olive-hover text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-full transition-colors"
        >
          {t.quotations.customizeAnother}
        </button>
      </div>

      {hasAnyItem && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCartFilter('ALL')}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
              cartFilter === 'ALL'
                ? 'bg-olive text-white shadow-xs'
                : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
            }`}
          >
            {t.quotations.filterAll} ({pendingQuotations.length + customerOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setCartFilter('PENDING')}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
              cartFilter === 'PENDING'
                ? 'bg-olive text-white shadow-xs'
                : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
            }`}
          >
            {t.quotations.filterPending} ({pendingQuotations.length})
          </button>
          <button
            type="button"
            onClick={() => setCartFilter('ORDERS')}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
              cartFilter === 'ORDERS'
                ? 'bg-olive text-white shadow-xs'
                : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
            }`}
          >
            {t.quotations.filterOrders} ({customerOrders.length})
          </button>
        </div>
      )}

      {!hasAnyItem ? (
        <div className="bg-white rounded-3xl border border-cream-dark p-12 text-center shadow-card">
          <div className="w-16 h-16 rounded-full bg-cream flex items-center justify-center text-olive mx-auto mb-4">
            <ShoppingBag className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-ink">{t.quotations.emptyTitle}</h2>
          <p className="text-sm text-ink-muted mt-1">{t.quotations.emptyDesc}</p>
          <button
            type="button"
            onClick={() => setScreen('CATALOG')}
            className="mt-5 bg-olive hover:bg-olive-hover text-white font-semibold px-6 py-2.5 rounded-full text-sm transition-colors"
          >
            {t.quotations.openCatalog}
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {/* SECTION 1: Pending Quotations Awaiting Confirmation */}
          {showPending && (
            <div className="space-y-5">
              <h2 className="text-lg font-extrabold text-ink tracking-tight flex items-center gap-2">
                <span>{t.quotations.pendingSectionTitle}</span>
                <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-0.5 rounded-full">
                  {pendingQuotations.length}
                </span>
              </h2>

              <div className="space-y-6">
                {pendingQuotations.map((q) => {
                  const { product, options, pricing, linkedOrder } = getQuotationDetails(q);
                  const displayProduct = product ? translateProduct(product) : undefined;
                  const countdown = formatCountdown(q.valid_until, new Date(), lang);
                  const acceptCheck = canAcceptQuotation(q, db.orders);
                  const supersededBy = db.quotations.find(
                    (other) => other.revision_of === q.quotation_id
                  );
                  const revisionSource = q.revision_of
                    ? db.quotations.find((other) => other.quotation_id === q.revision_of)
                    : null;
                  const addressVal =
                    addresses[q.quotation_id] ?? activeCustomer.default_address ?? '';
                  const lockReason = getLocalizedLockReason(
                    q.status,
                    countdown.expired,
                    Boolean(linkedOrder)
                  );

                  return (
                    <article
                      key={q.quotation_id}
                      className={`bg-white rounded-3xl border shadow-card overflow-hidden transition-all ${
                        q.status === 'SUPERSEDED'
                          ? 'border-cream-dark/80 opacity-85'
                          : 'border-cream-dark'
                      }`}
                    >
                      <div className="px-6 py-4 bg-cream/60 border-b border-cream-dark flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-mono text-sm font-extrabold text-ink">
                            #Q-{q.quotation_id}
                          </span>
                          <StatusBadge status={q.status} />

                          {q.revision_of && (
                            <span className="inline-flex items-center gap-1.5 bg-wood-oak/20 text-wood-walnut border border-wood-oak/40 text-xs font-bold px-3 py-1 rounded-full">
                              <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                              {t.quotations.revisionOf} #Q-{q.revision_of}
                            </span>
                          )}

                          {supersededBy && (
                            <span className="inline-flex items-center gap-1.5 bg-cream text-ink-muted border border-cream-dark text-xs font-semibold px-3 py-1 rounded-full">
                              {t.quotations.supersededBy} #Q-{supersededBy.quotation_id}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-ink-muted">
                            {t.quotations.issuedOn}{' '}
                            <strong className="text-ink">{formatDateTime(q.issued_at, lang)}</strong>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-bold px-3 py-1 rounded-full border ${
                              countdown.expired
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {countdown.expired
                              ? `${t.quotations.expiredLabel} (${q.valid_until.slice(0, 10)})`
                              : `${countdown.label} (${t.quotations.validUntilPrefix} ${q.valid_until.slice(0, 10)})`}
                          </span>
                        </div>
                      </div>

                      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-7 flex flex-col sm:flex-row gap-5">
                          <div className="w-full sm:w-44 h-40 rounded-2xl bg-cream/70 border border-cream-dark/60 flex items-center justify-center p-3 shrink-0">
                            {product && displayProduct && (
                              <FurnitureSvg
                                svgType={product.svgType}
                                name={displayProduct.name}
                                selectedOptions={options}
                              />
                            )}
                          </div>

                          <div className="flex-1 space-y-3">
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                                {product ? translateCategory(product.category) : ''} • #{q.product_id}
                              </span>
                              <h3 className="text-xl font-bold text-ink">
                                {displayProduct?.name ?? '—'}
                              </h3>
                            </div>

                            {revisionSource && (
                              <div className="text-xs bg-amber-50/70 border border-amber-200 rounded-xl px-3 py-2 text-amber-900">
                                <strong>{t.quotations.revisionBannerTitle}</strong>{' '}
                                {t.quotations.revisionBannerDesc}{' '}
                                <span className="font-mono font-bold">
                                  #Q-{revisionSource.quotation_id}
                                </span>
                                .
                              </div>
                            )}

                            <div>
                              <p className="text-xs font-bold text-ink-muted uppercase tracking-wider mb-1.5">
                                {t.quotations.selectedOptions} ({options.length})
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {options.map((opt) => (
                                  <span
                                    key={opt.option_id}
                                    className="inline-flex items-center gap-1.5 bg-canvas border border-cream-dark px-2.5 py-1 rounded-full text-xs"
                                  >
                                    <span className="font-bold text-olive">
                                      {translateOptionGroup(opt.option_group).title}:
                                    </span>
                                    <span className="text-ink font-medium">
                                      {translateOption(opt.option_value)}
                                    </span>
                                    <span className="text-ink-muted">
                                      ({formatExtraCost(opt.extra_cost, lang)})
                                    </span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="lg:col-span-5 bg-canvas rounded-2xl p-5 border border-cream-dark space-y-4">
                          <dl className="space-y-1.5 text-xs sm:text-sm">
                            <div className="flex justify-between text-ink-muted">
                              <dt>{t.quotations.basePrice}</dt>
                              <dd className="font-semibold text-ink">
                                {formatCurrency(pricing.basePrice, lang)}
                              </dd>
                            </div>
                            <div className="flex justify-between text-ink-muted">
                              <dt>{t.quotations.optionsSurcharges}</dt>
                              <dd className="font-semibold text-ink">
                                {formatCurrency(pricing.optionsTotal, lang)}
                              </dd>
                            </div>
                            <div className="flex justify-between text-ink-muted">
                              <dt>{t.quotations.deliveryFee}</dt>
                              <dd className="font-semibold text-ink">
                                {formatCurrency(pricing.deliveryFee, lang)}
                              </dd>
                            </div>
                            <div className="flex justify-between font-extrabold text-ink text-base pt-2 border-t border-cream-dark">
                              <dt>{t.quotations.totalAmount}</dt>
                              <dd className="text-olive">
                                {formatCurrency(pricing.totalAmount, lang)}
                              </dd>
                            </div>
                            <div className="flex justify-between text-xs font-bold text-olive bg-olive-light/70 px-3 py-2 rounded-xl">
                              <dt>{t.quotations.requiredDeposit}</dt>
                              <dd>{formatCurrency(pricing.requiredDeposit, lang)}</dd>
                            </div>
                          </dl>

                          {acceptCheck.allowed ? (
                            <form
                              onSubmit={(e) => void handleAccept(e, q.quotation_id)}
                              className="space-y-3 pt-1"
                            >
                              <div className="geppetto-field">
                                <label
                                  htmlFor={`addr-${q.quotation_id}`}
                                  className="block text-xs font-bold text-ink mb-1"
                                >
                                  {t.quotations.deliveryAddressLabel}{' '}
                                  <span aria-hidden="true" className="text-rose-600">*</span>
                                </label>
                                <textarea
                                  id={`addr-${q.quotation_id}`}
                                  name="delivery_address"
                                  required
                                  minLength={8}
                                  rows={2}
                                  autoComplete="street-address"
                                  data-error={`addr-err-${q.quotation_id}`}
                                  placeholder={t.quotations.deliveryAddressPlaceholder}
                                  value={addressVal}
                                  onChange={(e) =>
                                    setAddresses((prev) => ({
                                      ...prev,
                                      [q.quotation_id]: e.target.value,
                                    }))
                                  }
                                  className="w-full bg-white border border-cream-dark rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-ink outline-none focus:border-olive"
                                />
                                <div id={`addr-err-${q.quotation_id}`} className="field-error-msg">
                                  {t.quotations.deliveryAddressError}
                                </div>
                              </div>

                              <button
                                type="submit"
                                disabled={submittingQuoteId === q.quotation_id}
                                className="w-full min-h-[48px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-2xl shadow-sm transition-colors"
                              >
                                {submittingQuoteId === q.quotation_id
                                  ? t.common.saving
                                  : t.quotations.acceptConfirmBtn}
                              </button>
                            </form>
                          ) : (
                            <LockedTooltipButton
                              label={t.quotations.acceptConfirmBtn}
                              reason={lockReason}
                              onAttempt={() => showToast(lockReason, 'error')}
                              variant="neutral"
                            />
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 2: Confirmed Orders & Payments */}
          {showOrders && (
            <div className="space-y-5">
              <h2 className="text-lg font-extrabold text-ink tracking-tight flex items-center gap-2">
                <span>{t.quotations.ordersSectionTitle}</span>
                <span className="bg-olive-light text-olive text-xs font-bold px-2.5 py-0.5 rounded-full">
                  {customerOrders.length}
                </span>
              </h2>

              <div className="space-y-7">
                {customerOrders.map((order) => {
                  const quotation = db.quotations.find(
                    (q) => q.quotation_id === order.quotation_id
                  );
                  if (!quotation) return null;
                  const { product, options, pricing } = getQuotationDetails(quotation);
                  const displayProduct = product ? translateProduct(product) : undefined;
                  const financials = calculateOrderFinancials(order, pricing, db.payments);
                  const cancelCheck = canCancelOrder(order, options.length);
                  const localizedCancelReason = getLocalizedCancelReason(
                    order.status,
                    options.length
                  );

                  const historyRows = db.orderStatusHistory
                    .filter((h) => h.order_id === order.order_id)
                    .sort(
                      (a, b) => new Date(a.changed_at).getTime() - new Date(b.changed_at).getTime()
                    );

                  const paymentRows = db.payments
                    .filter((p) => p.order_id === order.order_id)
                    .sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());

                  const activeStepIdx = ORDER_LIFECYCLE_STEPS.indexOf(order.status);
                  const isSupersededQuote = quotation.status === 'SUPERSEDED';
                  const revisionChild = isSupersededQuote
                    ? db.quotations.find((q) => q.revision_of === quotation.quotation_id)
                    : null;

                  return (
                    <article
                      key={order.order_id}
                      className="bg-white rounded-3xl border border-cream-dark shadow-card overflow-hidden"
                    >
                      <div className="px-6 py-4 bg-cream/65 border-b border-cream-dark flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-mono text-base font-extrabold text-ink">
                            {t.orders.orderPrefix} #{order.order_id}
                          </span>
                          <StatusBadge status={order.status} />
                          <span className="text-xs font-medium text-ink-muted">
                            {t.orders.quotationRef}{' '}
                            <code className="font-mono text-ink">#Q-{order.quotation_id}</code> •{' '}
                            {options.length} {t.orders.customOptionsCount}
                          </span>
                        </div>
                        <span className="text-xs text-ink-muted">
                          {t.orders.placedOn} {formatDateTime(order.created_at, lang)}
                        </span>
                      </div>

                      {isSupersededQuote && (
                        <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                          <span className="flex items-center gap-2 font-semibold">
                            <AlertTriangle
                              className="w-4 h-4 text-amber-700 shrink-0"
                              aria-hidden="true"
                            />
                            {t.orders.supersededAlert}
                            {revisionChild ? ` (#Q-${revisionChild.quotation_id})` : ''}.
                          </span>
                          <button
                            type="button"
                            onClick={() => setCartFilter('PENDING')}
                            className="font-bold underline hover:text-amber-950"
                          >
                            {t.orders.reviewRevision}
                          </button>
                        </div>
                      )}

                      <div className="p-6 space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                          <div className="lg:col-span-7 space-y-5">
                            <div className="flex flex-col sm:flex-row gap-4">
                              <div className="w-full sm:w-36 h-32 rounded-2xl bg-cream/70 border border-cream-dark/60 flex items-center justify-center p-2 shrink-0">
                                {product && displayProduct && (
                                  <FurnitureSvg
                                    svgType={product.svgType}
                                    name={displayProduct.name}
                                    selectedOptions={options}
                                  />
                                )}
                              </div>
                              <div className="space-y-2">
                                <h3 className="text-xl font-bold text-ink">
                                  {displayProduct?.name}
                                </h3>
                                <p className="text-xs text-ink-muted">
                                  <strong className="text-ink">{t.orders.deliveryAddress}</strong>{' '}
                                  {order.delivery_address}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {options.map((opt) => (
                                    <span
                                      key={opt.option_id}
                                      className="text-[11px] bg-canvas border border-cream-dark px-2.5 py-0.5 rounded-full text-ink font-medium"
                                    >
                                      {translateOptionGroup(opt.option_group).title}:{' '}
                                      {translateOption(opt.option_value)}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {/* Visual Stepper */}
                            <div className="bg-canvas rounded-2xl p-4 border border-cream-dark">
                              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3">
                                {t.orders.lifecycleTitle}
                              </p>
                              {order.status === 'CANCELLED' ? (
                                <div className="flex items-center gap-2 text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 text-sm font-bold">
                                  <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                                  {t.orders.cancelledNotice}{' '}
                                  {financials.refundableAmount > 0
                                    ? `${formatCurrency(financials.refundableAmount, lang)} ${t.orders.refundableMsg}`
                                    : t.orders.refundSettledMsg}
                                </div>
                              ) : (
                                <ol className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                                  {ORDER_LIFECYCLE_STEPS.map((step, idx) => {
                                    const done = activeStepIdx > idx || order.status === 'DELIVERED';
                                    const current =
                                      activeStepIdx === idx && order.status !== 'DELIVERED';
                                    return (
                                      <li
                                        key={step}
                                        className={`p-2.5 rounded-xl border text-center transition-all ${
                                          current
                                            ? 'bg-olive text-white border-olive shadow-xs'
                                            : done
                                              ? 'bg-olive-light text-olive border-olive/30'
                                              : 'bg-white text-ink-muted border-cream-dark'
                                        }`}
                                      >
                                        <span className="block text-[10px] font-bold">
                                          {done && !current
                                            ? `✓ ${t.orders.stepDone}`
                                            : `${t.orders.stepPrefix} ${idx + 1}`}
                                        </span>
                                        <span className="block text-[11px] font-bold mt-0.5 leading-tight">
                                          {translateStatus(step)}
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ol>
                              )}
                            </div>

                            {/* Timeline */}
                            <div>
                              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2.5">
                                {t.orders.timelineTitle} ({historyRows.length}{' '}
                                {t.orders.entriesLabel})
                              </h4>
                              <ol className="space-y-2 border-l-2 border-cream-dark pl-4 ml-2">
                                {historyRows.map((entry) => (
                                  <li key={entry.history_id} className="relative text-xs">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full bg-olive absolute -left-[21px] top-1 ring-4 ring-white"
                                      aria-hidden="true"
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                      <StatusBadge status={entry.status} />
                                      <span className="text-ink-muted font-medium">
                                        {formatDateTime(entry.changed_at, lang)}
                                      </span>
                                      <span className="text-[10px] font-bold text-wood-warm uppercase">
                                        {t.orders.byRole} {translateRole(entry.changed_by_role)}
                                      </span>
                                    </div>
                                    <p className="text-ink mt-0.5">{entry.note}</p>
                                  </li>
                                ))}
                              </ol>
                            </div>
                          </div>

                          {/* Financial Summary & Payment Actions */}
                          <div className="lg:col-span-5 space-y-4">
                            <div className="bg-canvas rounded-2xl p-5 border border-cream-dark space-y-4">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <h4 className="text-sm font-bold text-ink">
                                  {t.orders.financialSummary}
                                </h4>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {(() => {
                                    const inv = (db.issuedDocuments ?? []).find(
                                      (d) => d.order_id === order.order_id
                                    );
                                    if (!inv) return null;
                                    const code = `INV-${inv.doc_year}-${String(inv.doc_number).padStart(4, '0')}`;
                                    return (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-olive bg-white border border-olive/30 px-2.5 py-0.5 rounded-full">
                                        {code}
                                      </span>
                                    );
                                  })()}
                                  {financials.isDepositSatisfied ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-olive bg-olive-light px-2.5 py-0.5 rounded-full">
                                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      {t.orders.depositPaidBadge}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                                      <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                                      {t.orders.depositDueBy} {financials.depositDueAt.slice(0, 10)}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <dl className="space-y-2 text-sm">
                                <div className="flex justify-between text-ink-muted">
                                  <dt>{t.orders.totalOrderPrice}</dt>
                                  <dd className="font-bold text-ink">
                                    {formatCurrency(financials.totalPrice, lang)}
                                  </dd>
                                </div>
                                <div className="flex justify-between text-ink-muted">
                                  <dt>{t.orders.requiredDeposit}</dt>
                                  <dd className="font-semibold text-ink">
                                    {formatCurrency(financials.requiredDeposit, lang)}
                                  </dd>
                                </div>
                                <div className="flex justify-between text-ink-muted">
                                  <dt>{t.orders.grossPaid}</dt>
                                  <dd className="font-bold text-olive">
                                    {formatCurrency(financials.grossPaid, lang)}
                                  </dd>
                                </div>
                                {financials.refundTotal > 0 && (
                                  <div className="flex justify-between text-rose-700">
                                    <dt>{t.orders.refundsIssued}</dt>
                                    <dd className="font-bold">
                                      −{formatCurrency(financials.refundTotal, lang)}
                                    </dd>
                                  </div>
                                )}
                                <div className="flex justify-between text-base font-extrabold text-ink pt-2 border-t border-cream-dark">
                                  <dt>{t.orders.remainingBalance}</dt>
                                  <dd
                                    className={
                                      financials.remainingBalance > 0
                                        ? 'text-wood-walnut'
                                        : 'text-olive'
                                    }
                                  >
                                    {formatCurrency(financials.remainingBalance, lang)}
                                  </dd>
                                </div>
                              </dl>

                              {order.status !== 'CANCELLED' && (
                                <div className="space-y-2.5 pt-1">
                                  {!financials.isDepositSatisfied && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openCheckoutModal({
                                          orderId: order.order_id,
                                          paymentType: 'DEPOSIT',
                                          amount: Math.max(
                                            0,
                                            financials.requiredDeposit - financials.depositPaid
                                          ),
                                        })
                                      }
                                      className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-olive hover:bg-olive-hover text-white font-semibold text-sm py-3 px-4 rounded-2xl shadow-sm transition-colors"
                                    >
                                      <CreditCard className="w-4 h-4" aria-hidden="true" />
                                      {t.orders.payDepositBtn} (
                                      {formatCurrency(
                                        financials.requiredDeposit - financials.depositPaid,
                                        lang
                                      )}
                                      )
                                    </button>
                                  )}

                                  {financials.isDepositSatisfied &&
                                    financials.remainingBalance > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openCheckoutModal({
                                            orderId: order.order_id,
                                            paymentType: 'BALANCE',
                                            amount: financials.remainingBalance,
                                          })
                                        }
                                        className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-wood-warm hover:bg-wood-walnut text-white font-semibold text-sm py-3 px-4 rounded-2xl shadow-sm transition-colors"
                                      >
                                        <CreditCard className="w-4 h-4" aria-hidden="true" />
                                        {t.orders.payBalanceBtn} (
                                        {formatCurrency(financials.remainingBalance, lang)})
                                      </button>
                                    )}

                                  {financials.isFullyPaid && (
                                    <div className="text-center text-xs font-bold text-olive bg-olive-light border border-olive/25 rounded-xl py-2.5">
                                      {t.orders.fullPaidBanner}
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className="pt-3 border-t border-cream-dark">
                                <h5 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                                  {t.orders.paymentsLedger} ({paymentRows.length})
                                </h5>
                                {paymentRows.length === 0 ? (
                                  <p className="text-xs text-ink-muted italic">
                                    {t.orders.noPayments}
                                  </p>
                                ) : (
                                  <ul className="space-y-1.5">
                                    {paymentRows.map((p) => (
                                      <li
                                        key={p.payment_id}
                                        className="flex items-center justify-between gap-2 bg-white border border-cream-dark/70 rounded-xl px-3 py-2 text-xs"
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <StatusBadge status={p.payment_type} />
                                          <div className="truncate">
                                            <span className="text-ink-muted block">
                                              {formatDateTime(p.paid_at, lang)}
                                            </span>
                                            {p.reference_note && (
                                              <span className="text-[10px] text-ink-muted block truncate">
                                                {p.reference_note}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        <span className="font-bold text-ink shrink-0">
                                          {formatCurrency(p.amount, lang)}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </div>

                            <div className="bg-cream/60 rounded-2xl p-4 border border-cream-dark flex flex-col gap-3">
                              <div>
                                <h5 className="text-xs font-bold uppercase tracking-wider text-ink">
                                  {t.orders.cancelSectionTitle}
                                </h5>
                                <p className="text-xs text-ink-muted mt-0.5">
                                  {localizedCancelReason}
                                </p>
                              </div>

                              {cancelCheck.allowed ? (
                                <button
                                  type="button"
                                  onClick={() => setCancelTargetOrderId(order.order_id)}
                                  className="self-start inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors"
                                >
                                  <XCircle className="w-4 h-4" aria-hidden="true" />
                                  {t.orders.cancelBtn} #{order.order_id}
                                </button>
                              ) : (
                                <LockedTooltipButton
                                  label={`${t.orders.cancelBtn} #${order.order_id}`}
                                  reason={localizedCancelReason}
                                  onAttempt={() => showToast(localizedCancelReason, 'error')}
                                />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Payment Checkout Modal */}
      <ModalDialog
        open={Boolean(checkoutTarget)}
        onClose={() => setCheckoutTarget(null)}
        title={
          checkoutTarget?.paymentType === 'DEPOSIT'
            ? t.checkout.titleDeposit
            : t.checkout.titleBalance
        }
        badge={t.checkout.badge}
        maxWidthClass="max-w-lg"
      >
        {checkoutTarget && (
          <form onSubmit={(e) => void handleCheckoutSubmit(e)} className="p-6 space-y-5 bg-white">
            <div className="bg-olive-light/70 border border-olive/25 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-olive uppercase tracking-wider">
                  {t.checkout.orderLabel} #{checkoutTarget.orderId}
                </p>
                <p className="text-xs text-ink-muted">{t.checkout.amountDue}</p>
              </div>
              <span className="text-2xl font-extrabold text-olive">
                {formatCurrency(checkoutTarget.amount, lang)}
              </span>
            </div>

            <div className="flex items-center gap-2 bg-cream p-1 rounded-full">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('CARD');
                  setCheckoutError(null);
                }}
                className={`flex-1 py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  paymentMethod === 'CARD' ? 'bg-olive text-white shadow-xs' : 'text-ink-muted'
                }`}
              >
                <CreditCard className="w-4 h-4" aria-hidden="true" />
                {t.checkout.methodCard}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('BANK_TRANSFER');
                  setCheckoutError(null);
                }}
                className={`flex-1 py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  paymentMethod === 'BANK_TRANSFER'
                    ? 'bg-olive text-white shadow-xs'
                    : 'text-ink-muted'
                }`}
              >
                <Building2 className="w-4 h-4" aria-hidden="true" />
                {t.checkout.methodBank}
              </button>
            </div>

            {checkoutError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
              >
                {checkoutError}
              </div>
            )}

            {paymentMethod === 'CARD' ? (
              <div className="space-y-3.5">
                <div>
                  <label htmlFor="chk-cardholder" className="block text-xs font-bold text-ink mb-1">
                    {t.checkout.cardholderLabel}
                  </label>
                  <input
                    id="chk-cardholder"
                    type="text"
                    required
                    value={cardholderName}
                    onChange={(e) => setCardholderName(e.target.value)}
                    placeholder={t.checkout.cardholderPlaceholder}
                    className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                  />
                </div>
                <div>
                  <label htmlFor="chk-cardnum" className="block text-xs font-bold text-ink mb-1">
                    {t.checkout.cardNumberLabel}
                  </label>
                  <input
                    id="chk-cardnum"
                    type="text"
                    inputMode="numeric"
                    required
                    value={cardNumber}
                    onChange={(e) => handleCardNumberInput(e.target.value)}
                    placeholder={t.checkout.cardNumberPlaceholder}
                    className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm font-mono text-ink outline-none focus:border-olive"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="chk-expiry" className="block text-xs font-bold text-ink mb-1">
                      {t.checkout.expiryLabel}
                    </label>
                    <input
                      id="chk-expiry"
                      type="text"
                      inputMode="numeric"
                      required
                      value={cardExpiry}
                      onChange={(e) => handleExpiryInput(e.target.value)}
                      placeholder={t.checkout.expiryPlaceholder}
                      className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm font-mono text-ink outline-none focus:border-olive"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-cvc" className="block text-xs font-bold text-ink mb-1">
                      {t.checkout.cvcLabel}
                    </label>
                    <input
                      id="chk-cvc"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      required
                      value={cardCvc}
                      onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder={t.checkout.cvcPlaceholder}
                      className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm font-mono text-ink outline-none focus:border-olive"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  {t.checkout.securityNote}
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="rounded-2xl bg-cream/80 border border-cream-dark p-3.5 text-xs text-ink leading-relaxed">
                  {t.checkout.bankInfoBox}
                </div>
                <div>
                  <label htmlFor="chk-sender" className="block text-xs font-bold text-ink mb-1">
                    {t.checkout.senderLabel}
                  </label>
                  <input
                    id="chk-sender"
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder={t.checkout.senderPlaceholder}
                    className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                  />
                </div>
                <div>
                  <label htmlFor="chk-ref" className="block text-xs font-bold text-ink mb-1">
                    {t.checkout.transferRefLabel}
                  </label>
                  <input
                    id="chk-ref"
                    type="text"
                    value={transferRef}
                    onChange={(e) => setTransferRef(e.target.value)}
                    placeholder={t.checkout.transferRefPlaceholder}
                    className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2 border-t border-cream-dark">
              <button
                type="button"
                onClick={() => setCheckoutTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-cream hover:bg-cream-dark text-ink text-sm font-semibold"
              >
                {t.checkout.cancel}
              </button>
              <button
                type="submit"
                disabled={processingPayment}
                className="px-6 py-2.5 rounded-xl bg-olive hover:bg-olive-hover disabled:opacity-60 text-white text-sm font-semibold"
              >
                {processingPayment ? t.checkout.processing : t.checkout.submitPay}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Cancel Order Confirmation Modal */}
      <ModalDialog
        open={cancelTargetOrderId !== null}
        onClose={() => setCancelTargetOrderId(null)}
        title={t.orders.cancelConfirmTitle}
        maxWidthClass="max-w-md"
      >
        <div className="p-6 space-y-5 bg-white">
          <p className="text-sm text-ink-muted leading-relaxed">{t.orders.cancelConfirmDesc}</p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCancelTargetOrderId(null)}
              className="px-4 py-2.5 rounded-xl bg-cream hover:bg-cream-dark text-ink text-sm font-semibold"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              disabled={cancellingOrder}
              onClick={() => void handleConfirmCancel()}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold"
            >
              {t.orders.cancelConfirmBtn}
            </button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
};
