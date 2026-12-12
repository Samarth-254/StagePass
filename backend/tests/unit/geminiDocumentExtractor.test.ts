import { AppError } from '../../src/errors/AppError';
import {
  GeminiClientLike,
  GeminiDocumentExtractor,
} from '../../src/services/extraction/geminiDocumentExtractor';

describe('GeminiDocumentExtractor', () => {
  const sampleFile = {
    buffer: Buffer.from('%PDF-1.4 sample'),
    mimeType: 'application/pdf',
  };

  it('parses valid structured JSON output and passes base64 inlineData', async () => {
    const generateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        events: [
          {
            eventCode: 'CON-01',
            name: 'Indie Night',
            venue: 'Mumbai Arena',
            category: 'concert',
            date: '2027-01-15',
            time: '19:30',
            ticketPrice: 999,
            totalSeats: 200,
          },
        ],
      }),
    });
    const fakeClient: GeminiClientLike = { models: { generateContent } };

    const extractor = new GeminiDocumentExtractor({
      apiKey: 'test-secret-key-should-never-leak',
      model: 'gemini-3.5-flash-lite',
      timeoutMs: 5000,
      client: fakeClient,
    });

    const result = await extractor.extract(sampleFile);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Indie Night');
    expect(generateContent).toHaveBeenCalledTimes(1);
    const callArg = generateContent.mock.calls[0][0];
    expect(callArg.model).toBe('gemini-3.5-flash-lite');
    expect(callArg.contents[0]).toEqual({
      inlineData: {
        mimeType: 'application/pdf',
        data: sampleFile.buffer.toString('base64'),
      },
    });
  });

  it('throws 422 NO_EVENTS_FOUND when Gemini returns an empty events array', async () => {
    const fakeClient: GeminiClientLike = {
      models: {
        generateContent: jest.fn().mockResolvedValue({
          text: JSON.stringify({ events: [] }),
        }),
      },
    };
    const extractor = new GeminiDocumentExtractor({
      apiKey: 'secret-key',
      model: 'gemini-2.5-flash',
      timeoutMs: 5000,
      client: fakeClient,
    });

    await expect(extractor.extract(sampleFile)).rejects.toMatchObject({
      statusCode: 422,
      code: 'NO_EVENTS_FOUND',
    });
  });

  it('throws 502 EXTRACTION_FAILED on malformed JSON or schema mismatch', async () => {
    const fakeClient: GeminiClientLike = {
      models: {
        generateContent: jest.fn().mockResolvedValue({ text: '{not-valid-json' }),
      },
    };
    const extractor = new GeminiDocumentExtractor({
      apiKey: 'secret-key',
      model: 'gemini-2.5-flash',
      timeoutMs: 5000,
      client: fakeClient,
    });

    await expect(extractor.extract(sampleFile)).rejects.toMatchObject({
      statusCode: 502,
      code: 'EXTRACTION_FAILED',
    });
  });

  it('throws 504 EXTRACTION_TIMEOUT when request times out or aborts', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    const fakeClient: GeminiClientLike = {
      models: {
        generateContent: jest.fn().mockRejectedValue(abortErr),
      },
    };
    const extractor = new GeminiDocumentExtractor({
      apiKey: 'secret-key',
      model: 'gemini-2.5-flash',
      timeoutMs: 5000,
      client: fakeClient,
    });

    await expect(extractor.extract(sampleFile)).rejects.toMatchObject({
      statusCode: 504,
      code: 'EXTRACTION_TIMEOUT',
    });
  });

  it('maps provider errors to 502 EXTRACTION_FAILED without leaking raw details or API key', async () => {
    const fakeClient: GeminiClientLike = {
      models: {
        generateContent: jest
          .fn()
          .mockRejectedValue(new Error('429 RESOURCE_EXHAUSTED for key super-secret-api-key')),
      },
    };
    const extractor = new GeminiDocumentExtractor({
      apiKey: 'super-secret-api-key',
      model: 'gemini-2.5-flash',
      timeoutMs: 5000,
      client: fakeClient,
    });

    let caught: unknown;
    try {
      await extractor.extract(sampleFile);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).statusCode).toBe(502);
    expect((caught as AppError).code).toBe('EXTRACTION_FAILED');
    expect((caught as AppError).message).not.toContain('super-secret-api-key');
    expect((caught as AppError).message).not.toContain('RESOURCE_EXHAUSTED');
  });
});
