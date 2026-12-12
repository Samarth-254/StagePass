export interface ApiErrorDetail {
  path?: string;
  message: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: ApiErrorDetail[];
}

export interface ApiErrorResponse {
  error: ApiErrorBody;
}

export interface PaginationMeta {
  page: number | null;
  limit: number;
  total: number;
  totalPages: number | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
  nextCursor?: string | null;
  hasMore?: boolean;
}
