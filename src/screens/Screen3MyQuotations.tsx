import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, GitBranch, PackageCheck } from 'lucide-react';
import { FurnitureSvg } from '../components/furniture/FurnitureSvg';
import { LockedTooltipButton } from '../components/ui/LockedTooltipButton';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import { canAcceptQuotation } from '../utils/businessRules';
import { formatCountdown, formatCurrency, formatDateTime, formatExtraCost } from '../utils/format';

export const Screen3MyQuotations: React.FC = () => {
  const {
    lang,
    t,
    translateProduct,
    translateOption,
    translateCategory,
    translateOptionGroup,
    translateError,
  } = useI18n();
  const {
    db,
    activeCustomer,
    acceptQuotation,
    getQuotationDetails,
    setScreen,
    showToast,
  } = useGeppetto();

  const [addresses, setAddresses] = useState<Record<number, string>>({});
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  const customerQuotations = useMemo(() => {
    if (!activeCustomer) return [];
    return db.quotations
      .filter((q) => q.customer_id === activeCustomer.customer_id)
      .sort((a, b) => new Date(b.issued_at).getTime() - new Date(a.issued_at).getTime());
  }, [activeCustomer, db.quotations]);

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
    setSubmittingId(quotationId);
    await acceptQuotation(quotationId, addr);
    setSubmittingId(null);
  };

  const getLocalizedLockReason = (qStatus: string, expired: boolean, hasOrder: boolean) => {
    if (hasOrder) return translateError('QUOTATION_ALREADY_ORDERED');
    if (qStatus === 'SUPERSEDED') return translateError('QUOTATION_SUPERSEDED');
    if (qStatus === 'ACCEPTED') return translateError('QUOTATION_ALREADY_ACCEPTED');
    if (expired) return translateError('QUOTATION_EXPIRED');
    return '';
  };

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

      {customerQuotations.length === 0 ? (
        <div className="bg-white rounded-3xl border border-cream-dark p-12 text-center shadow-card">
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
        <div className="space-y-6">
          {customerQuotations.map((q) => {
            const { product, options, pricing, linkedOrder } = getQuotationDetails(q);
            const displayProduct = product ? translateProduct(product) : undefined;
            const countdown = formatCountdown(q.valid_until, new Date(), lang);
            const acceptCheck = canAcceptQuotation(q, db.orders);
            const supersededBy = db.quotations.find((other) => other.revision_of === q.quotation_id);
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
                  q.status === 'SUPERSEDED' ? 'border-cream-dark/80 opacity-85' : 'border-cream-dark'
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
                        q.status === 'ACCEPTED'
                          ? 'bg-olive-light text-olive border-olive/30'
                          : countdown.expired
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {q.status === 'ACCEPTED'
                        ? `${t.quotations.acceptedOn} ${formatDateTime(q.accepted_at, lang)}`
                        : countdown.expired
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
                        <h2 className="text-xl font-bold text-ink">
                          {displayProduct?.name ?? '—'}
                        </h2>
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
                        <dd className="text-olive">{formatCurrency(pricing.totalAmount, lang)}</dd>
                      </div>
                      <div className="flex justify-between text-xs font-bold text-olive bg-olive-light/70 px-3 py-2 rounded-xl">
                        <dt>{t.quotations.requiredDeposit}</dt>
                        <dd>{formatCurrency(pricing.requiredDeposit, lang)}</dd>
                      </div>
                    </dl>

                    {linkedOrder ? (
                      <div className="bg-white border border-olive/30 rounded-2xl p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-olive">
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            {t.quotations.orderCreated}: #{linkedOrder.order_id}
                          </span>
                          <StatusBadge status={linkedOrder.status} />
                        </div>
                        <button
                          type="button"
                          disabled
                          className="w-full bg-cream text-ink-muted text-xs font-semibold py-2.5 rounded-xl cursor-not-allowed border border-cream-dark"
                        >
                          {t.quotations.acceptedLocked}
                        </button>
                        <button
                          type="button"
                          onClick={() => setScreen('ORDERS')}
                          className="w-full inline-flex items-center justify-center gap-1.5 bg-olive hover:bg-olive-hover text-white text-xs font-semibold py-2.5 rounded-xl transition-colors"
                        >
                          <PackageCheck className="w-4 h-4" aria-hidden="true" />
                          {t.quotations.manageOrderPrefix} #{linkedOrder.order_id}{' '}
                          {t.quotations.manageOrderSuffix}
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : acceptCheck.allowed ? (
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
                          disabled={submittingId === q.quotation_id}
                          className="w-full min-h-[48px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-2xl shadow-sm transition-colors"
                        >
                          {submittingId === q.quotation_id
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
      )}
    </section>
  );
};
