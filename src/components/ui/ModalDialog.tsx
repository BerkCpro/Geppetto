import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { wireDialogLightDismissFallback } from '../../utils/modernUiPolyfills';

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  badge?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  title,
  badge,
  maxWidthClass = 'max-w-5xl',
  children,
}) => {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const cleanupFallback = wireDialogLightDismissFallback(dialog);
    const onCloseEvent = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', onCloseEvent);

    return () => {
      cleanupFallback();
      dialog.removeEventListener('close', onCloseEvent);
    };
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={`m-auto w-[calc(100%-1.5rem)] ${maxWidthClass} max-h-[92dvh] rounded-3xl bg-canvas text-ink border border-cream-dark shadow-2xl p-0 overflow-hidden backdrop:bg-ink/60 backdrop:backdrop-blur-sm`}
    >
      <div className="flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 bg-white border-b border-cream-dark/80 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {badge && (
              <span className="bg-olive-light text-olive text-xs font-bold px-3 py-1 rounded-full shrink-0">
                {badge}
              </span>
            )}
            <h2 id={titleId} className="text-lg sm:text-xl font-bold text-ink truncate">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close('cancel')}
            aria-label={t.common.closeModal}
            className="p-2 rounded-full bg-cream hover:bg-cream-dark text-ink transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1">{children}</div>
      </div>
    </dialog>
  );
};
