import {
  DocumentExtractor,
  RawExtractedEvent,
} from '../../src/services/extraction/documentExtractor';

/**
 * Configurable in-memory DocumentExtractor fake for unit and integration tests.
 */
export class FakeDocumentExtractor implements DocumentExtractor {
  private rows: RawExtractedEvent[] = [];
  private errorToThrow: Error | null = null;
  public calls: Array<{ mimeType: string; size: number }> = [];

  setRows(rows: RawExtractedEvent[]): void {
    this.rows = rows;
    this.errorToThrow = null;
  }

  setError(error: Error): void {
    this.errorToThrow = error;
  }

  async extract(file: { buffer: Buffer; mimeType: string }): Promise<RawExtractedEvent[]> {
    this.calls.push({ mimeType: file.mimeType, size: file.buffer.length });
    if (this.errorToThrow) {
      throw this.errorToThrow;
    }
    return this.rows;
  }
}
