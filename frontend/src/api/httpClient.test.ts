import { describe, expect, it } from 'vitest';
import { AxiosHeaders } from 'axios';
import { httpClient } from './httpClient';

type RequestInterceptorHandler = {
  fulfilled: (config: {
    data?: unknown;
    headers: AxiosHeaders | Record<string, string>;
  }) => { data?: unknown; headers: AxiosHeaders | Record<string, string> };
};

describe('httpClient request interceptor', () => {
  it('removes Content-Type header when sending FormData so browser sets multipart boundary', () => {
    const handlers = (
      httpClient.interceptors.request as unknown as { handlers: RequestInterceptorHandler[] }
    ).handlers;
    const handler = handlers[0];

    const headers = new AxiosHeaders({ 'Content-Type': 'application/json' });
    const formData = new FormData();
    formData.append('file', new Blob(['%PDF-1.4'], { type: 'application/pdf' }), 'schedule.pdf');

    const result = handler.fulfilled({ data: formData, headers });
    expect((result.headers as AxiosHeaders).get('Content-Type')).toBeUndefined();
  });

  it('keeps Content-Type application/json for regular JSON requests', () => {
    const handlers = (
      httpClient.interceptors.request as unknown as { handlers: RequestInterceptorHandler[] }
    ).handlers;
    const handler = handlers[0];

    const headers = new AxiosHeaders({ 'Content-Type': 'application/json' });
    const result = handler.fulfilled({ data: { hello: 'world' }, headers });
    expect((result.headers as AxiosHeaders).get('Content-Type')).toBe('application/json');
  });
});
