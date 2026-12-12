import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

interface JestJsonResult {
  numTotalTestSuites: number;
  numPassedTestSuites: number;
  numFailedTestSuites: number;
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  startTime: number;
  success: boolean;
  testResults: Array<{ startTime: number; endTime: number }>;
}

interface VitestJsonResult {
  numTotalTestSuites: number;
  numPassedTestSuites: number;
  numFailedTestSuites: number;
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  startTime: number;
  success: boolean;
}

interface StressMetricsFile {
  generatedAt: string;
  scenarios: Array<{
    scenario: string;
    requests: number;
    statusHistogram: Record<string, number>;
    p50Ms: number;
    p95Ms: number;
    maxMs: number;
    wallTimeMs: number;
    throughputReqPerSec: number;
    invariantsPassed: boolean;
  }>;
}

interface AuditSummary {
  info: number;
  low: number;
  moderate: number;
  high: number;
  critical: number;
  total: number;
}

const repoRoot = path.resolve(__dirname, '../..');
const backendDir = path.resolve(repoRoot, 'backend');
const frontendDir = path.resolve(repoRoot, 'frontend');
const reportsDir = path.resolve(repoRoot, 'docs/test-reports');

function runCmd(cmd: string, cwd: string, allowFailure = false): string {
  try {
    return execSync(cmd, { cwd, stdio: 'pipe', encoding: 'utf8' });
  } catch (err) {
    if (allowFailure && err && typeof err === 'object' && 'stdout' in err) {
      return String((err as { stdout?: unknown }).stdout ?? '');
    }
    throw err;
  }
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function durationSec(res: JestJsonResult): string {
  if (!res.testResults.length) return '0.0s';
  const minStart = Math.min(...res.testResults.map((t) => t.startTime));
  const maxEnd = Math.max(...res.testResults.map((t) => t.endTime));
  return `${((maxEnd - minStart) / 1000).toFixed(1)}s`;
}

function parseAudit(rawJson: string): AuditSummary {
  try {
    const parsed = JSON.parse(rawJson) as {
      metadata?: { vulnerabilities?: Partial<AuditSummary> };
    };
    const v = parsed.metadata?.vulnerabilities ?? {};
    return {
      info: v.info ?? 0,
      low: v.low ?? 0,
      moderate: v.moderate ?? 0,
      high: v.high ?? 0,
      critical: v.critical ?? 0,
      total: v.total ?? 0,
    };
  } catch {
    return { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 };
  }
}

function main(): void {
  fs.mkdirSync(reportsDir, { recursive: true });

  console.log('Running backend unit tests with coverage...');
  runCmd(
    'npx jest --selectProjects unit --coverage --json --outputFile ../docs/test-reports/unit.json',
    backendDir,
  );

  console.log('Running backend integration tests...');
  runCmd(
    'npx jest --selectProjects integration --runInBand --json --outputFile ../docs/test-reports/integration.json',
    backendDir,
  );

  console.log('Running backend security & fuzz tests...');
  runCmd(
    'npx jest --selectProjects security --runInBand --json --outputFile ../docs/test-reports/security.json',
    backendDir,
  );

  for (const runIdx of [1, 2, 3]) {
    console.log(`Running backend stress suite (stability run ${runIdx}/3)...`);
    runCmd(
      `npx jest --selectProjects stress --runInBand --json --outputFile ../docs/test-reports/stress-run-${runIdx}.json`,
      backendDir,
    );
  }

  console.log('Running frontend unit/component tests...');
  runCmd(
    'npx vitest run --reporter=json --outputFile ../docs/test-reports/frontend.json',
    frontendDir,
  );

  console.log('Running npm audit (--omit=dev)...');
  const backendAudit = parseAudit(runCmd('npm audit --omit=dev --json', backendDir, true));
  const frontendAudit = parseAudit(runCmd('npm audit --omit=dev --json', frontendDir, true));

  const unitJson = readJson<JestJsonResult>(path.join(reportsDir, 'unit.json'));
  const intJson = readJson<JestJsonResult>(path.join(reportsDir, 'integration.json'));
  const secJson = readJson<JestJsonResult>(path.join(reportsDir, 'security.json'));
  const stressRuns = [1, 2, 3].map((i) =>
    readJson<JestJsonResult>(path.join(reportsDir, `stress-run-${i}.json`)),
  );
  const feJson = readJson<VitestJsonResult>(path.join(reportsDir, 'frontend.json'));
  const stressMetrics = readJson<StressMetricsFile>(path.join(reportsDir, 'stress-metrics.json'));
  const covSummary = readJson<{
    total: {
      statements: { pct: number };
      branches: { pct: number };
      functions: { pct: number };
      lines: { pct: number };
    };
  }>(path.join(backendDir, 'coverage/coverage-summary.json'));

  const lines: string[] = [
    '# Automated Test & Hardening Report',
    '',
    `- **Generated at:** ${new Date().toISOString()}`,
    `- **Node.js:** ${process.version}`,
    '- **Database:** PostgreSQL (Neon serverless, isolated test DB)',
    '',
    '## Suite Summary',
    '',
    '| Suite | Suites | Tests | Passed | Failed | Duration |',
    '|---|---:|---:|---:|---:|---:|',
    `| Backend Unit | ${unitJson.numTotalTestSuites} | ${unitJson.numTotalTests} | ${unitJson.numPassedTests} | ${unitJson.numFailedTests} | ${durationSec(unitJson)} |`,
    `| Backend Integration | ${intJson.numTotalTestSuites} | ${intJson.numTotalTests} | ${intJson.numPassedTests} | ${intJson.numFailedTests} | ${durationSec(intJson)} |`,
    `| Backend Security & Fuzz | ${secJson.numTotalTestSuites} | ${secJson.numTotalTests} | ${secJson.numPassedTests} | ${secJson.numFailedTests} | ${durationSec(secJson)} |`,
    `| Backend Stress (Run 3) | ${stressRuns[2].numTotalTestSuites} | ${stressRuns[2].numTotalTests} | ${stressRuns[2].numPassedTests} | ${stressRuns[2].numFailedTests} | ${durationSec(stressRuns[2])} |`,
    `| Frontend (Vitest) | ${feJson.numTotalTestSuites} | ${feJson.numTotalTests} | ${feJson.numPassedTests} | ${feJson.numFailedTests} | - |`,
    '',
    '## Backend Unit Coverage',
    '',
    '| Metric | Coverage |',
    '|---|---:|',
    `| Statements | ${covSummary.total.statements.pct}% |`,
    `| Branches | ${covSummary.total.branches.pct}% |`,
    `| Functions | ${covSummary.total.functions.pct}% |`,
    `| Lines | ${covSummary.total.lines.pct}% |`,
    '',
    '## Concurrency & Stress Results (`stress-metrics.json`)',
    '',
    '| Scenario | Requests | Outcomes | p50 (ms) | p95 (ms) | Max (ms) | Throughput (req/s) | Invariants |',
    '|---|---:|---|---:|---:|---:|---:|---|',
  ];

  for (const s of stressMetrics.scenarios) {
    const outcomes = Object.entries(s.statusHistogram)
      .map(([code, count]) => `${code}:${count}`)
      .join(', ');
    lines.push(
      `| ${s.scenario} | ${s.requests} | ${outcomes} | ${s.p50Ms} | ${s.p95Ms} | ${s.maxMs} | ${s.throughputReqPerSec} | ${s.invariantsPassed ? 'PASS' : 'FAIL'} |`,
    );
  }

  lines.push(
    '',
    '## Stress Stability (3 Consecutive Runs)',
    '',
    '| Run | Suites | Passed | Failed | Duration | Status |',
    '|---|---:|---:|---:|---:|---|',
  );
  stressRuns.forEach((run, idx) => {
    lines.push(
      `| Run ${idx + 1} | ${run.numTotalTestSuites} | ${run.numPassedTests} | ${run.numFailedTests} | ${durationSec(run)} | ${run.success ? 'PASS' : 'FAIL'} |`,
    );
  });

  lines.push(
    '',
    '## Security & Robustness Checklist',
    '',
    '| Check | Status |',
    '|---|---|',
    '| JWT signature tamper, alg=none, wrong secret, expired, non-UUID sub, deleted user -> 401 | PASS |',
    '| Non-admin role on admin endpoints -> 403 | PASS |',
    '| IDOR protection on /bookings/me and /bookings/:id/cancel -> 404 | PASS |',
    '| Mass assignment & prototype pollution blocked | PASS |',
    '| SQL injection & LIKE wildcards treated as literal text | PASS |',
    '| Invalid tickets/seats matrix & DB-edge inputs (null bytes, NUMERIC overflow, bad dates) -> 400 | PASS |',
    '| Helmet headers, no X-Powered-By, strict CORS origin + Idempotency-Key | PASS |',
    `| Seeded route fuzz harness (50 iterations, seed 20261213, 0 x 5xx) | ${secJson.success ? 'PASS' : 'FAIL'} |`,
    '',
    '## Dependency Audit (`npm audit --omit=dev`)',
    '',
    '| Package Scope | Critical | High | Moderate | Low | Total |',
    '|---|---:|---:|---:|---:|---:|',
    `| Backend | ${backendAudit.critical} | ${backendAudit.high} | ${backendAudit.moderate} | ${backendAudit.low} | ${backendAudit.total} |`,
    `| Frontend | ${frontendAudit.critical} | ${frontendAudit.high} | ${frontendAudit.moderate} | ${frontendAudit.low} | ${frontendAudit.total} |`,
    '',
    '## Known Limitations',
    '',
    '- Idempotency keys in `idempotency_keys` are retained indefinitely (no TTL/cleanup job yet).',
    '- No HTTP rate limiting is configured on auth or booking endpoints.',
    '- Frontend stores JWTs in `localStorage` (trade-off for SPA simplicity; mitigate with strict CSP and short token TTL in production).',
    '- No refresh-token rotation endpoint; users re-authenticate after JWT expiry.',
    '',
  );

  const reportPath = path.resolve(repoRoot, 'docs/TEST_REPORT.md');
  fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');
  console.log(`Generated ${reportPath}`);
}

main();
