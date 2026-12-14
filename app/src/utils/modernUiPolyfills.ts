/**
 * Progressive-enhancement helpers following modern web standards:
 * 1. Fallback for popover="hint" -> "auto" when hint is treated as manual
 * 2. Light-dismiss fallback for <dialog closedby="any">
 * 3. :user-invalid -> aria-invalid & aria-describedby synchronization + live announcer
 */

let initialized = false;
const wiredDialogs = new WeakSet<HTMLDialogElement>();

export function wireDialogLightDismissFallback(dialog: HTMLDialogElement): () => void {
  if ('closedBy' in HTMLDialogElement.prototype || wiredDialogs.has(dialog)) {
    return () => {};
  }
  wiredDialogs.add(dialog);

  const isOutside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  let pressedOutside = false;
  const onPointerDown = (e: PointerEvent) => {
    if (dialog.getAttribute('closedby') !== 'any') return;
    pressedOutside = isOutside(e);
  };
  const onPointerUp = (e: PointerEvent) => {
    if (dialog.getAttribute('closedby') !== 'any') return;
    if (pressedOutside && isOutside(e) && dialog.open) {
      dialog.close('backdrop');
    }
    pressedOutside = false;
  };

  dialog.addEventListener('pointerdown', onPointerDown);
  dialog.addEventListener('pointerup', onPointerUp);

  return () => {
    dialog.removeEventListener('pointerdown', onPointerDown);
    dialog.removeEventListener('pointerup', onPointerUp);
  };
}

export function initModernUiEnhancements(): () => void {
  if (typeof document === 'undefined' || initialized) {
    return () => {};
  }
  initialized = true;

  // 1. Switch popover="hint" toggletips to "auto" on open when browser lacks hint support
  const probe = document.createElement('div');
  probe.setAttribute('popover', 'hint');
  const supportsHint = (probe as HTMLElement & { popover?: string }).popover === 'hint';

  const onBeforeToggle = (event: Event) => {
    const toggleEvent = event as Event & { target: HTMLElement; newState?: string };
    const target = toggleEvent.target;
    if (!target || !(target instanceof HTMLElement)) return;
    const isToggletip =
      target.getAttribute('popover') === 'hint' &&
      Boolean(target.id) &&
      Boolean(document.querySelector(`[popovertarget="${CSS.escape(target.id)}"]`));
    if (!supportsHint && toggleEvent.newState === 'open' && isToggletip) {
      target.setAttribute('popover', 'auto');
    }
  };

  document.addEventListener('beforetoggle', onBeforeToggle, true);

  // 2. Sync aria-expanded on toggletip triggers from native toggle event
  const onPopoverToggle = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.id) return;
    const isOpen = target.matches(':popover-open, .\\:popover-open');
    document
      .querySelectorAll<HTMLButtonElement>(`[popovertarget="${CSS.escape(target.id)}"], [interestfor="${CSS.escape(target.id)}"]`)
      .forEach((trigger) => {
        if (trigger.hasAttribute('popovertarget')) {
          trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        }
      });
  };
  document.addEventListener('toggle', onPopoverToggle, true);

  // 3. Synchronize :user-invalid with aria-invalid + aria-describedby + single polite announcer
  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.className = 'visually-hidden';
  document.body.append(announcer);

  let announceTimer: ReturnType<typeof setTimeout> | undefined;
  let announcedField: HTMLElement | null = null;
  const flagged = new WeakSet<Element>();
  const announced = new WeakSet<Element>();

  const linkError = (el: HTMLElement, shown: boolean) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const announceError = (el: HTMLElement) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const errorEl = document.getElementById(errorId);
    if (!errorEl) return;
    const labelText = (el as HTMLInputElement).labels?.[0]?.textContent?.trim() || '';
    const msgText = errorEl.textContent?.replace(/\s+/g, ' ').trim() || '';
    if (!msgText) return;
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = labelText ? `${labelText}: ${msgText}` : msgText;
    }, 450);
  };

  const syncAria = (el: EventTarget | null, announce = false) => {
    if (!(el instanceof HTMLElement) || !el.matches('input, select, textarea')) return;
    let invalid = false;
    try {
      invalid = el.matches(':user-invalid') || el.classList.contains('user-invalid-fallback');
    } catch {
      invalid = el.classList.contains('user-invalid-fallback');
    }

    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  const onBlur = (e: FocusEvent) => syncAria(e.target, true);
  const onInput = (e: Event) => {
    if (e.target instanceof HTMLElement && e.target.hasAttribute('aria-invalid')) {
      syncAria(e.target, false);
    }
  };
  const onChange = (e: Event) => syncAria(e.target, true);
  const onInvalid = (e: Event) => {
    if (e.target instanceof HTMLElement) {
      announced.add(e.target);
      syncAria(e.target, false);
    }
  };
  const onReset = (e: Event) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    setTimeout(() => {
      Array.from(form.elements).forEach((el) => syncAria(el, false));
    });
  };

  document.addEventListener('blur', onBlur, true);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange, true);
  document.addEventListener('invalid', onInvalid, true);
  document.addEventListener('reset', onReset, true);

  return () => {
    document.removeEventListener('beforetoggle', onBeforeToggle, true);
    document.removeEventListener('toggle', onPopoverToggle, true);
    document.removeEventListener('blur', onBlur, true);
    document.removeEventListener('input', onInput);
    document.removeEventListener('change', onChange, true);
    document.removeEventListener('invalid', onInvalid, true);
    document.removeEventListener('reset', onReset, true);
    announcer.remove();
    initialized = false;
  };
}
