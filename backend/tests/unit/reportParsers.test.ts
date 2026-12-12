import {
  aggregateLayerCoverage,
  parseAuditFindings,
  parseVitestSummary,
} from '../../scripts/reportParsers';

describe('reportParsers', () => {
  it('counts Vitest test files from testResults.length instead of describe-block numTotalTestSuites', () => {
    const sampleVitestJson = {
      numTotalTestSuites: 30,
      numPassedTestSuites: 30,
      numFailedTestSuites: 0,
      numTotalTests: 38,
      numPassedTests: 38,
      numFailedTests: 0,
      testResults: Array.from({ length: 15 }, (_, i) => ({ name: `file-${i}.test.ts` })),
    };

    expect(parseVitestSummary(sampleVitestJson)).toEqual({
      suites: 15,
      tests: 38,
      passed: 38,
      failed: 0,
    });
  });

  it('aggregates combined coverage per layer from coverage-summary.json', () => {
    const summary = {
      total: {
        statements: { covered: 90, total: 100, pct: 90 },
        branches: { covered: 40, total: 50, pct: 80 },
        functions: { covered: 20, total: 25, pct: 80 },
        lines: { covered: 90, total: 100, pct: 90 },
      },
      'D:\\repo\\backend\\src\\controllers\\auth.controller.ts': {
        statements: { covered: 8, total: 10, pct: 80 },
        branches: { covered: 2, total: 4, pct: 50 },
        functions: { covered: 2, total: 2, pct: 100 },
        lines: { covered: 8, total: 10, pct: 80 },
      },
      'D:\\repo\\backend\\src\\services\\auth.service.ts': {
        statements: { covered: 18, total: 20, pct: 90 },
        branches: { covered: 8, total: 10, pct: 80 },
        functions: { covered: 4, total: 5, pct: 80 },
        lines: { covered: 18, total: 20, pct: 90 },
      },
    };

    const layers = aggregateLayerCoverage(summary);
    const ctrl = layers.find((l) => l.layer === 'controllers');
    expect(ctrl).toEqual({
      layer: 'controllers',
      statementsPct: 80,
      branchesPct: 50,
      functionsPct: 100,
      linesPct: 80,
    });
  });

  it('extracts detailed npm audit findings including direct/transitive and fix availability', () => {
    const sampleAudit = {
      vulnerabilities: {
        qs: {
          name: 'qs',
          severity: 'high',
          isDirect: false,
          range: '<6.14.1',
          fixAvailable: true,
          via: [{ title: 'Prototype Pollution in qs', url: 'https://example.com' }],
        },
      },
    };

    const findings = parseAuditFindings(sampleAudit, 'Backend');
    expect(findings).toEqual([
      expect.objectContaining({
        scope: 'Backend',
        packageName: 'qs',
        severity: 'high',
        title: 'Prototype Pollution in qs',
        range: '<6.14.1',
        fixAvailable: 'Yes',
        dependencyType: 'Transitive',
      }),
    ]);
  });
});
