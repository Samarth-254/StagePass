import { API_BASE_URL, CURRENCY_CODE, CURRENCY_LOCALE } from './constants';

const currencyFormatter = new Intl.NumberFormat(CURRENCY_LOCALE, {
  style: 'currency',
  currency: CURRENCY_CODE,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatPrice(amount: number): string {
  return amount === 0 ? 'Free' : formatCurrency(amount);
}

export function formatLocalDateTime(isoString: string): string {
  return dateTimeFormatter.format(new Date(isoString));
}

export function toIsoWithOffset(localDateTimeValue: string): string {
  return new Date(localDateTimeValue).toISOString();
}

export function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function resolveImageUrl(imageUrl?: string | null): string | null {
  if (!imageUrl) return null;
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  if (imageUrl.startsWith('/')) {
    const origin = API_BASE_URL.replace(/\/api$/, '');
    return `${origin}${imageUrl}`;
  }
  return imageUrl;
}
