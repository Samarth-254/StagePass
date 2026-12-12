import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import {
  DocumentExtractor,
  DocumentExtractorInput,
  RawExtractedEvent,
} from './documentExtractor';
import { EVENT_EXTRACTION_PROMPT } from './extractionPrompt';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export interface GeminiClientLike {
  models: {
    generateContent(params: {
      model: string;
      contents: Array<
        | { inlineData: { mimeType: string; data: string } }
        | { text: string }
      >;
      config?: Record<string, unknown>;
    }): Promise<{ text?: string }>;
  };
}

export interface GeminiDocumentExtractorOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  client?: GeminiClientLike;
}

const rawExtractedEventSchema = z.object({
  eventCode: z.string().nullable().optional().transform((v) => v ?? null),
  name: z.string().nullable().optional().transform((v) => v ?? null),
  venue: z.string().nullable().optional().transform((v) => v ?? null),
  category: z.string().nullable().optional().transform((v) => v ?? null),
  date: z.string().nullable().optional().transform((v) => v ?? null),
  time: z.string().nullable().optional().transform((v) => v ?? null),
  ticketPrice: z.number().nullable().optional().transform((v) => v ?? null),
  totalSeats: z.number().nullable().optional().transform((v) => v ?? null),
});

const geminiResponseSchema = z.object({
  events: z.array(rawExtractedEventSchema),
});

const RESPONSE_JSON_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    events: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          eventCode: { type: Type.STRING, nullable: true },
          name: { type: Type.STRING, nullable: true },
          venue: { type: Type.STRING, nullable: true },
          category: { type: Type.STRING, nullable: true },
          date: { type: Type.STRING, nullable: true },
          time: { type: Type.STRING, nullable: true },
          ticketPrice: { type: Type.NUMBER, nullable: true },
          totalSeats: { type: Type.INTEGER, nullable: true },
        },
        required: [
          'eventCode',
          'name',
          'venue',
          'category',
          'date',
          'time',
          'ticketPrice',
          'totalSeats',
        ],
      },
    },
  },
  required: ['events'],
};

function isTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === 'AbortError' ||
    err.name === 'TimeoutError' ||
    /timed?\s*out|aborted/i.test(err.message)
  );
}

/**
 * Gemini Vision implementation of DocumentExtractor using the official `@google/genai` SDK.
 * This is the only module in the codebase that imports `@google/genai`.
 */
export class GeminiDocumentExtractor implements DocumentExtractor {
  private readonly client: GeminiClientLike;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(options: GeminiDocumentExtractorOptions) {
    this.model = options.model;
    this.timeoutMs = options.timeoutMs;
    this.client =
      options.client ??
      (new GoogleGenAI({ apiKey: options.apiKey }) as unknown as GeminiClientLike);
  }

  async extract(file: DocumentExtractorInput): Promise<RawExtractedEvent[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let responseText: string | undefined;
    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: [
          {
            inlineData: {
              mimeType: file.mimeType,
              data: file.buffer.toString('base64'),
            },
          },
          { text: EVENT_EXTRACTION_PROMPT },
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_JSON_SCHEMA,
          abortSignal: controller.signal,
        },
      });
      responseText = response.text;
    } catch (err) {
      if (isTimeoutError(err)) {
        throw new AppError(
          504,
          'EXTRACTION_TIMEOUT',
          'Document extraction timed out. Please try again.',
        );
      }
      throw new AppError(
        502,
        'EXTRACTION_FAILED',
        'Document extraction service failed. Please try again later.',
      );
    } finally {
      clearTimeout(timer);
    }

    if (!responseText) {
      throw new AppError(
        502,
        'EXTRACTION_FAILED',
        'Failed to parse extracted events from document.',
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(responseText);
    } catch {
      throw new AppError(
        502,
        'EXTRACTION_FAILED',
        'Failed to parse extracted events from document.',
      );
    }

    const validated = geminiResponseSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AppError(
        502,
        'EXTRACTION_FAILED',
        'Failed to parse extracted events from document.',
      );
    }

    if (validated.data.events.length === 0) {
      throw new AppError(
        422,
        'NO_EVENTS_FOUND',
        'No events were found in the uploaded document.',
      );
    }

    return validated.data.events;
  }
}
