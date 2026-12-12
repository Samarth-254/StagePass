export interface VitestJsonLike {
  numTotalTests?: number;
  numPassedTests?: number;
  numFailedTests?: number;
  testResults?: unknown[];
}

export interface ParsedVitestSummary {
  suites: number;
  tests: number;
  passed: number;
  failed: number;
}

export function parseVitestSummary(raw: VitestJsonLike): ParsedVitestSummary {
  return {
    suites: Array.isArray(raw.testResults) ? raw.testResults.length : 0,
    tests: raw.numTotalTests ?? 0,
    passed: raw.numPassedTests ?? 0,
    failed: raw.numFailedTests ?? 0,
  };
}

export interface CoverageMetric {
  covered: number;
  total: number;
  pct: number;
}

export interface CoverageFileEntry {
  statements: CoverageMetric;
  branches: CoverageMetric;
  functions: CoverageMetric;
  lines: CoverageMetric;
}

export type CoverageSummaryJson = Record<string, CoverageFileEntry>;

export interface LayerCoverageRow {
  layer: string;
  statementsPct: number;
  branchesPct: number;
  functionsPct: number;
  linesPct: number;
}

const TARGET_LAYERS = ['controllers', 'services', 'models', 'middlewares', 'utils', 'validators'];

function pct(covered: number, total: number): number {
  if (total === 0) return 100;
  return Number(((covered / total) * 100).toFixed(2));
}

export function aggregateLayerCoverage(summary: CoverageSummaryJson): LayerCoverageRow[] {
  const buckets = new Map<
    string,
    { sCov: number; sTot: number; bCov: number; bTot: number; fCov: number; fTot: number; lCov: number; lTot: number }
  >();

  for (const layer of TARGET_LAYERS) {
    buckets.set(layer, {
      sCov: 0,
      sTot: 0,
      bCov: 0,
      bTot: 0,
      fCov: 0,
      fTot: 0,
      lCov: 0,
      lTot: 0,
    });
  }

  for (const [filePath, entry] of Object.entries(summary)) {
    if (filePath === 'total') continue;
    const normalized = filePath.replace(/\\/g, '/');
    for (const layer of TARGET_LAYERS) {
      if (normalized.includes(`/src/${layer}/`)) {
        const b = buckets.get(layer)!;
        b.sCov += entry.statements.covered;
        b.sTot += entry.statements.total;
        b.bCov += entry.branches.covered;
        b.bTot += entry.branches.total;
        b.fCov += entry.functions.covered;
        b.fTot += entry.functions.total;
        b.lCov += entry.lines.covered;
        b.lTot += entry.lines.total;
        break;
      }
    }
  }

  return TARGET_LAYERS.map((layer) => {
    const b = buckets.get(layer)!;
    return {
      layer,
      statementsPct: pct(b.sCov, b.sTot),
      branchesPct: pct(b.bCov, b.bTot),
      functionsPct: pct(b.fCov, b.fTot),
      linesPct: pct(b.lCov, b.lTot),
    };
  });
}

export interface AuditFindingRow {
  scope: string;
  packageName: string;
  severity: string;
  title: string;
  range: string;
  fixAvailable: string;
  dependencyType: 'Direct' | 'Transitive';
  reachableInProd: string;
  recommendation: string;
}

export function parseAuditFindings(
  rawAudit: { vulnerabilities?: Record<string, unknown> },
  scope: string,
): AuditFindingRow[] {
  const vulns = rawAudit.vulnerabilities ?? {};
  const rows: AuditFindingRow[] = [];

  for (const [pkg, val] of Object.entries(vulns)) {
    const v = val as {
      severity?: string;
      isDirect?: boolean;
      range?: string;
      fixAvailable?: boolean | { name?: string; version?: string };
      via?: Array<string | { title?: string }>;
    };

    const viaTitles = (v.via ?? [])
      .map((item) => (typeof item === 'string' ? item : item.title))
      .filter((t): t is string => Boolean(t));

    // Skip meta-packages that only point to a transitive child package when child has the advisory
    const hasOwnAdvisory = (v.via ?? []).some((item) => typeof item === 'object' && item !== null);
    if (!hasOwnAdvisory && viaTitles.length > 0) {
      continue;
    }

    const fixStr =
      v.fixAvailable === true
        ? 'Yes'
        : v.fixAvailable && typeof v.fixAvailable === 'object'
          ? `Yes (${v.fixAvailable.name ?? pkg})`
          : 'No';

    const reachableInProd =
      pkg === 'qs'
        ? 'Low (Express query parser limits depth/arrayLimit; monitor & upgrade when safe)'
        : pkg === 'react-router' || pkg === 'react-router-dom' || pkg === 'remix'
          ? 'Client-side SPA routing (review advisory applicability to browser router)'
          : 'Check call path in runtime bundle';

    rows.push({
      scope,
      packageName: pkg,
      severity: v.severity ?? 'unknown',
      title: viaTitles[0] ?? 'Advisory reported by npm audit',
      range: v.range ?? '*',
      fixAvailable: fixStr,
      dependencyType: v.isDirect ? 'Direct' : 'Transitive',
      reachableInProd,
      recommendation:
        fixStr === 'No'
          ? 'Monitor upstream release; no non-breaking fix available.'
          : 'Upgrade via `npm audit fix` or bump parent dependency in a dedicated maintenance PR.',
    });
  }

  return rows;
}
