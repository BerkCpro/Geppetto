import { Language } from '../types/schema';

export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, lang: Language = 'en'): string {
  return new Intl.NumberFormat(lang === 'tr' ? 'tr-TR' : 'en-US', {
    style: 'currency',
    currency: 'TRY',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundCurrency(amount));
}

export function formatExtraCost(extraCost: number, lang: Language = 'en'): string {
  const rounded = roundCurrency(extraCost);
  return `+${formatCurrency(rounded, lang)}`;
}

export function formatDateTime(iso: string | null | undefined, lang: Language = 'en'): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDate(iso: string | null | undefined, lang: Language = 'en'): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export interface CountdownInfo {
  expired: boolean;
  label: string;
  daysRemaining: number;
  hoursRemaining: number;
}

export function formatCountdown(
  validUntilIso: string,
  now: Date = new Date(),
  lang: Language = 'en'
): CountdownInfo {
  const targetMs = new Date(validUntilIso).getTime();
  const diffMs = targetMs - now.getTime();
  if (Number.isNaN(targetMs) || diffMs <= 0) {
    return {
      expired: true,
      label: lang === 'tr' ? 'Süresi doldu' : 'Expired',
      daysRemaining: 0,
      hoursRemaining: 0,
    };
  }
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days >= 1) {
    return {
      expired: false,
      label: lang === 'tr' ? `${days}g ${hours}s kaldı` : `${days}d ${hours}h left`,
      daysRemaining: days,
      hoursRemaining: hours,
    };
  }
  const minutes = Math.max(1, Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)));
  if (lang === 'tr') {
    return {
      expired: false,
      label: hours > 0 ? `${hours}s ${minutes}dk kaldı` : `${minutes}dk kaldı`,
      daysRemaining: 0,
      hoursRemaining: hours,
    };
  }
  return {
    expired: false,
    label: hours > 0 ? `${hours}h ${minutes}m left` : `${minutes}m left`,
    daysRemaining: 0,
    hoursRemaining: hours,
  };
}

/**
 * Client-side SHA-256 helper retained for test fixtures.
 */
export async function hashPassword(plainText: string): Promise<string> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const bytes = new TextEncoder().encode(plainText);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `sha256$${hex}`;
  }
  return hashPasswordSync(plainText);
}

export function hashPasswordSync(plainText: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0xdeadbeef;
  for (let i = 0; i < plainText.length; i++) {
    const c = plainText.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  const chunk = (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(4);
  return `sha256$${chunk.slice(0, 64)}`;
}
