import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  aggregateLayerCoverage,
  AuditFindingRow,
  CoverageSummaryJson,
  parseAuditFindings,
  parseVitestSummary,
  VitestJsonLike,
} from './reportParsers';

interface JestAssertionResult {
  title: string;
  fullName: string;
  status: 'passed' | 'failed' | 'pending' | 'skipped' | 'todo';
}

interface JestJsonResult {
  numTotalTestSuites: number;
  numPassedTestSuites: number;
  numFailedTestSuites: number;
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  startTime: number;
  success: boolean;
  testResults: Array<{
    startTime: number;
    endTime: number;
    assertionResults?: JestAssertionResult[];
  }>;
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

function main(): void {
  fs.mkdirSync(reportsDir, { recursive: true });

  console.log('Running backend unit + integration suites for combined coverage...');
  runCmd(
    'npx jest --selectProjects unit integration --coverage --runInBand --json --outputFile ../docs/test-reports/unit-integration.json',
    backendDir,
  );

  console.log('Running backend unit suite for suite breakdown...');
  runCmd(
    'npx jest --selectProjects unit --json --outputFile ../docs/test-reports/unit.json',
    backendDir,
  );

  console.log('Running backend integration suite for suite breakdown...');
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
  const backendAuditRaw = JSON.parse(
    runCmd('npm audit --omit=dev --json', backendDir, true) || '{}',
  ) as { vulnerabilities?: Record<string, unknown> };
  const frontendAuditRaw = JSON.parse(
    runCmd('npm audit --omit=dev --json', frontendDir, true) || '{}',
  ) as { vulnerabilities?: Record<string, unknown> };

  const unitJson = readJson<JestJsonResult>(path.join(reportsDir, 'unit.json'));
  const intJson = readJson<JestJsonResult>(path.join(reportsDir, 'integration.json'));
  const secJson = readJson<JestJsonResult>(path.join(reportsDir, 'security.json'));
  const stressRuns = [1, 2, 3].map((i) =>
    readJson<JestJsonResult>(path.join(reportsDir, `stress-run-${i}.json`)),
  );
  const feJson = readJson<VitestJsonLike>(path.join(reportsDir, 'frontend.json'));
  const feSummary = parseVitestSummary(feJson);
  const stressMetrics = readJson<StressMetricsFile>(path.join(reportsDir, 'stress-metrics.json'));
  const covSummary = readJson<CoverageSummaryJson>(
    path.join(backendDir, 'coverage/coverage-summary.json'),
  );
  const layerCov = aggregateLayerCoverage(covSummary);
  const auditFindings: AuditFindingRow[] = [
    ...parseAuditFindings(backendAuditRaw, 'Backend'),
    ...parseAuditFindings(frontendAuditRaw, 'Frontend'),
  ];

  const lines: string[] = [
    '# Automated Test & Hardening Report',
    '',
    `- **Generated at:** ${new Date().toISOString()}`,
    `- **Node.js:** ${process.version}`,
    '- **Database:** PostgreSQL (Neon serverless, isolated test DB)',
    '- **Coverage Source:** Combined Backend Unit + Integration suites (`jest --selectProjects unit integration --coverage --runInBand`)',
    '',
    '## Suite Summary',
    '',
    '| Suite | Suites / Files | Tests | Passed | Failed | Duration |',
    '|---|---:|---:|---:|---:|---:|',
    `| Backend Unit | ${unitJson.numTotalTestSuites} | ${unitJson.numTotalTests} | ${unitJson.numPassedTests} | ${unitJson.numFailedTests} | ${durationSec(unitJson)} |`,
    `| Backend Integration | ${intJson.numTotalTestSuites} | ${intJson.numTotalTests} | ${intJson.numPassedTests} | ${intJson.numFailedTests} | ${durationSec(intJson)} |`,
    `| Backend Security & Fuzz | ${secJson.numTotalTestSuites} | ${secJson.numTotalTests} | ${secJson.numPassedTests} | ${secJson.numFailedTests} | ${durationSec(secJson)} |`,
    `| Backend Stress (Run 3) | ${stressRuns[2].numTotalTestSuites} | ${stressRuns[2].numTotalTests} | ${stressRuns[2].numPassedTests} | ${stressRuns[2].numFailedTests} | ${durationSec(stressRuns[2])} |`,
    `| Frontend (Vitest) | ${feSummary.suites} | ${feSummary.tests} | ${feSummary.passed} | ${feSummary.failed} | - |`,
    '',
    '## Combined Backend Coverage (Unit + Integration)',
    '',
    '| Scope | Statements | Branches | Functions | Lines |',
    '|---|---:|---:|---:|---:|',
    `| **Overall** | **${covSummary.total.statements.pct}%** | **${covSummary.total.branches.pct}%** | **${covSummary.total.functions.pct}%** | **${covSummary.total.lines.pct}%** |`,
    ...layerCov.map(
      (l) =>
        `| \`src/${l.layer}/\` | ${l.statementsPct}% | ${l.branchesPct}% | ${l.functionsPct}% | ${l.linesPct}% |`,
    ),
    '',
    '## Concurrency & Stress Results (`stress-metrics.json`)',
    '',
    '| Scenario | Requests | Status Histogram | p50 (ms) | p95 (ms) | Max (ms) | Throughput (req/s) | Invariants |',
    '|---|---:|---|---:|---:|---:|---:|---|',
  ];

  for (const s of stressMetrics.scenarios) {
    const histogram = Object.entries(s.statusHistogram)
      .map(([code, count]) => `${code}x${count}`)
      .join(', ');
    lines.push(
      `| ${s.scenario} | ${s.requests} | ${histogram} | ${s.p50Ms} | ${s.p95Ms} | ${s.maxMs} | ${s.throughputReqPerSec} | ${s.invariantsPassed ? 'PASS' : 'FAIL'} |`,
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
    '## Security & Fuzz Named Test Cases',
    '',
    '| Test Case | Status |',
    '|---|---|',
  );

  for (const suite of secJson.testResults) {
    for (const testCase of suite.assertionResults ?? []) {
      const statusLabel = testCase.status === 'passed' ? 'PASS' : testCase.status.toUpperCase();
      lines.push(`| ${testCase.title.replace(/\|/g, '\\|')} | ${statusLabel} |`);
    }
  }

  lines.push(
    '',
    '## Dependency Audit (`npm audit --omit=dev`)',
    '',
    '| Scope | Package | Severity | Advisory | Vulnerable Range | Fix Available | Dependency | Reachable in Prod | Recommendation |',
    '|---|---|---|---|---|---|---|---|---|',
  );

  if (auditFindings.length === 0) {
    lines.push('| All | None | - | No production vulnerabilities reported | - | - | - | - | - |');
  } else {
    for (const f of auditFindings) {
      lines.push(
        `| ${f.scope} | \`${f.packageName}\` | ${f.severity} | ${f.title.replace(/\|/g, '\\|')} | \`${f.range}\` | ${f.fixAvailable} | ${f.dependencyType} | ${f.reachableInProd} | ${f.recommendation} |`,
      );
    }
  }

  lines.push(
    '',
    '## Known Limitations',
    '',
    '- Idempotency keys in `idempotency_keys` are retained indefinitely (no TTL/cleanup job yet).',
    '- No HTTP rate limiting is configured on auth or booking endpoints.',
    '- Frontend stores JWTs in `localStorage` (trade-off for SPA simplicity; mitigate with strict CSP and short token TTL in production).',
    '- No refresh-token rotation endpoint; users re-authenticate after JWT expiry.',
    '- Uploaded event images are stored on local disk (`backend/uploads/`) and served via Express static middleware; ephemeral container filesystems require object storage (S3/R2) in production.',
    '',
  );

  const reportPath = path.resolve(repoRoot, 'docs/TEST_REPORT.md');
  fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');
  console.log(`Generated ${reportPath}`);
}

main();
