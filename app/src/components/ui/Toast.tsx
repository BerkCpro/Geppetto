import React from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useGeppetto } from '../../store/GeppettoContext';

export const Toast: React.FC = () => {
  const { t } = useI18n();
  const { toast, dismissToast } = useGeppetto();

  if (!toast) return null;

  const dotColor =
    toast.tone === 'error'
      ? 'bg-rose-400'
      : toast.tone === 'success'
      ? 'bg-emerald-400'
      : 'bg-wood-oak';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] sm:w-auto pointer-events-auto"
    >
      <div className="bg-ink text-white text-sm font-medium px-5 py-3 rounded-full shadow-xl flex items-center justify-between gap-3 border border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
          <span className="truncate sm:whitespace-normal">{toast.message}</span>
        </div>
        <button
          type="button"
          onClick={dismissToast}
          aria-label={t.common.dismissNotice}
          className="text-white/60 hover:text-white transition-colors shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
