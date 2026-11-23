import React, { useId } from 'react';
import { HelpCircle, Lock } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

export interface LockedTooltipButtonProps {
  label: string;
  reason: string;
  onAttempt?: () => void;
  variant?: 'danger' | 'neutral';
  className?: string;
}

export const LockedTooltipButton: React.FC<LockedTooltipButtonProps> = ({
  label,
  reason,
  onAttempt,
  variant = 'danger',
  className = '',
}) => {
  const { t } = useI18n();
  const tipId = useId().replace(/:/g, '');
  const buttonStyle =
    variant === 'danger'
      ? 'bg-rose-50/80 text-rose-800/70 border border-rose-200 cursor-not-allowed'
      : 'bg-cream text-ink-muted border border-cream-dark cursor-not-allowed';

  return (
    <div className={`inline-flex items-center gap-1.5 flex-wrap ${className}`}>
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={`${tipId}-desc`}
        onClick={onAttempt}
        className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${buttonStyle}`}
      >
        <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      <button
        type="button"
        aria-label={`${t.common.whyLocked}: ${label}`}
        aria-expanded="false"
        popoverTarget={tipId}
        popoverTargetAction="show"
        {...({ interestfor: tipId } as Record<string, string>)}
        className="w-8 h-8 rounded-full bg-cream hover:bg-cream-dark text-ink-muted hover:text-ink border border-cream-dark flex items-center justify-center transition-colors shrink-0"
      >
        <HelpCircle className="w-4 h-4" aria-hidden="true" />
      </button>

      <div
        id={tipId}
        role="tooltip"
        {...({ popover: 'hint' } as Record<string, string>)}
        className="geppetto-hint-popover max-w-xs rounded-2xl bg-ink text-white text-xs leading-relaxed px-4 py-3 shadow-xl border border-white/10"
      >
        <p className="font-bold text-wood-oak mb-1">{t.common.ruleProtection}</p>
        <p>{reason}</p>
      </div>
      <span id={`${tipId}-desc`} className="visually-hidden">
        {reason}
      </span>
    </div>
  );
};
