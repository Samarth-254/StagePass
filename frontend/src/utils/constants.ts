export const CURRENCY_CODE = 'INR';
export const CURRENCY_LOCALE = 'en-IN';
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:3000/api';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

export const CATEGORY_LABELS: Record<(typeof EVENT_CATEGORIES)[number], string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
};
