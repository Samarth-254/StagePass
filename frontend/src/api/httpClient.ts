import axios, { AxiosError } from 'axios';
import { ApiErrorDetail, ApiErrorResponse } from '../types/api';
import { API_BASE_URL } from '../utils/constants';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details?: ApiErrorDetail[]) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let authTokenGetter: () => string | null = () => null;
let unauthorizedHandler: (() => void) | null = null;

export function configureHttpClientAuth(
  getToken: () => string | null,
  onUnauthorized: () => void,
): void {
  authTokenGetter = getToken;
  unauthorizedHandler = onUnauthorized;
}

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const token = authTokenGetter();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.data instanceof FormData && config.headers) {
    if (typeof (config.headers as { delete?: (k: string) => void }).delete === 'function') {
      (config.headers as { delete: (k: string) => void }).delete('Content-Type');
    } else {
      delete config.headers['Content-Type'];
    }
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status ?? 0;
    const apiError = error.response?.data?.error;
    const code = apiError?.code ?? 'NETWORK_ERROR';
    const serverMessage = apiError?.message;
    const friendlyMessage =
      status === 0
        ? 'Unable to reach the server. Please check your connection.'
        : getFriendlyErrorMessage(code, serverMessage);

    const requestUrl = error.config?.url ?? '';
    if (status === 401 && !requestUrl.includes('/auth/login')) {
      unauthorizedHandler?.();
    }

    return Promise.reject(new ApiClientError(status, code, friendlyMessage, apiError?.details));
  },
);
