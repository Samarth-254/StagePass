import fs from 'node:fs';
import path from 'node:path';

export interface StressScenarioMetrics {
  scenario: string;
  requests: number;
  statusHistogram: Record<string, number>;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
  wallTimeMs: number;
  throughputReqPerSec: number;
  invariantsPassed: boolean;
  seed?: number;
}

export interface TimedFetchResult {
  status: number;
  bodyText: string;
  bodyJson: unknown;
  durationMs: number;
}

export async function timedFetch(
  url: string,
  init?: RequestInit,
): Promise<TimedFetchResult> {
  const start = performance.now();
  const res = await fetch(url, init);
  const bodyText = await res.text();
  const durationMs = performance.now() - start;

  let bodyJson: unknown = undefined;
  try {
    bodyJson = bodyText ? JSON.parse(bodyText) : undefined;
  } catch {
    bodyJson = undefined;
  }

  return {
    status: res.status,
    bodyText,
    bodyJson,
    durationMs,
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(1));
}

export function computeScenarioMetrics(
  scenario: string,
  results: TimedFetchResult[],
  wallTimeMs: number,
  invariantsPassed: boolean,
  seed?: number,
): StressScenarioMetrics {
  const statusHistogram: Record<string, number> = {};
  for (const r of results) {
    const key = String(r.status);
    statusHistogram[key] = (statusHistogram[key] ?? 0) + 1;
  }

  const durations = results.map((r) => r.durationMs).sort((a, b) => a - b);
  const safeWall = Math.max(1, wallTimeMs);

  return {
    scenario,
    requests: results.length,
    statusHistogram,
    p50Ms: percentile(durations, 50),
    p95Ms: percentile(durations, 95),
    maxMs: durations.length ? Number(durations[durations.length - 1].toFixed(1)) : 0,
    wallTimeMs: Number(wallTimeMs.toFixed(1)),
    throughputReqPerSec: Number(((results.length / safeWall) * 1000).toFixed(1)),
    invariantsPassed,
    ...(seed !== undefined ? { seed } : {}),
  };
}

export function writeStressMetricsReport(metrics: StressScenarioMetrics[]): void {
  const outPath = path.resolve(__dirname, '../../../docs/test-reports/stress-metrics.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        scenarios: metrics,
      },
      null,
      2,
    ),
    'utf8',
  );
}
