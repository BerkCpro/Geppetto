import React from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { InspectionResult, OrderStatus, PaymentType, QuotationStatus } from '../../types/schema';

type StatusValue = QuotationStatus | OrderStatus | PaymentType | InspectionResult;

const BADGE_STYLES: Record<StatusValue, string> = {
  ISSUED: 'bg-amber-50 text-amber-800 border-amber-200',
  ACCEPTED: 'bg-olive-light text-olive border-olive/30',
  SUPERSEDED: 'bg-cream text-ink-muted border-cream-dark line-through',
  CONFIRMED: 'bg-amber-50 text-amber-800 border-amber-200',
  IN_PRODUCTION: 'bg-sky-50 text-sky-800 border-sky-200',
  QUALITY_CHECK: 'bg-purple-50 text-purple-800 border-purple-200',
  READY_FOR_DELIVERY: 'bg-teal-50 text-teal-800 border-teal-200',
  DISPATCHED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  DELIVERED: 'bg-olive-light text-olive border-olive/30',
  CANCELLED: 'bg-rose-50 text-rose-800 border-rose-200',
  DEPOSIT: 'bg-olive-light text-olive border-olive/30',
  BALANCE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  REFUND: 'bg-rose-50 text-rose-800 border-rose-200',
  PASS: 'bg-olive-light text-olive border-olive/30',
  FAIL: 'bg-rose-50 text-rose-800 border-rose-200',
};

export const StatusBadge: React.FC<{ status: StatusValue; label?: string }> = ({ status, label }) => {
  const { translateStatus } = useI18n();

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide border whitespace-nowrap ${BADGE_STYLES[status]}`}
    >
      {label ?? translateStatus(status)}
    </span>
  );
};
