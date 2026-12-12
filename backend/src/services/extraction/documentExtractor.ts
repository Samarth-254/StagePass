import { AppError } from '../../errors/AppError';

export interface RawExtractedEvent {
  eventCode: string | null;
  name: string | null;
  venue: string | null;
  category: string | null;
  date: string | null;
  time: string | null;
  ticketPrice: number | null;
  totalSeats: number | null;
}

export interface DocumentExtractorInput {
  buffer: Buffer;
  mimeType: string;
}

/**
 * Abstraction for extracting structured event candidates from uploaded PDF/image documents.
 */
export interface DocumentExtractor {
  extract(file: DocumentExtractorInput): Promise<RawExtractedEvent[]>;
}

/**
 * Fallback extractor wired when GEMINI_API_KEY is not configured.
 */
export class UnconfiguredDocumentExtractor implements DocumentExtractor {
  async extract(_file: DocumentExtractorInput): Promise<RawExtractedEvent[]> {
    void _file;
    throw new AppError(
      503,
      'EXTRACTION_NOT_CONFIGURED',
      'Document import is not configured on this server.',
    );
  }
}
