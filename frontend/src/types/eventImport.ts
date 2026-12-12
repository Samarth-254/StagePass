import { EventItem } from './event';

export interface ImportFieldError {
  field: string;
  code: string;
  message: string;
}

export interface NormalizedImportEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
}

export interface ImportPreviewRow {
  index: number;
  status: 'valid' | 'invalid';
  event: NormalizedImportEvent;
  codeGenerated: boolean;
  errors: ImportFieldError[];
}

export interface ImportPreviewResult {
  rows: ImportPreviewRow[];
  summary: {
    total: number;
    valid: number;
    invalid: number;
  };
}

export interface ImportConfirmRowResult {
  index: number;
  status: 'created' | 'failed';
  event?: EventItem;
  error?: {
    code: string;
    message: string;
  };
}

export interface ImportConfirmResult {
  results: ImportConfirmRowResult[];
  summary: {
    created: number;
    failed: number;
  };
}
