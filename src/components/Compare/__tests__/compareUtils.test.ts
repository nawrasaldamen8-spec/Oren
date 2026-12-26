import { describe, expect, it } from 'vitest';
import { type AnalysisResult, type SizeRow } from '../../../core/analyzer/analyzer';
import { type WorkspaceFile } from '../../../core/workspace/workspace';
import {
  buildCompareChartData,
  buildCompareRows,
  encodeFileTarget,
  encodePresetTarget,
  formatRatio,
  pickLargestUncapped,
  resolveCompareTarget,
} from '../compareUtils';

function makeRow(n: number, ops: number, durationMs: number, capped = false): SizeRow {
  const m = { ops, comparisons: ops, writes: 0, durationMs, capped, distribution: 'Random' as const };
  return { n, best: m, average: m, worst: m };
}

function makeResult(rows: readonly SizeRow[]): AnalysisResult {
  const empty = { bigO: 'O(n)' as const, rSquared: 0.99, distribution: 'Random' as const, validPoints: rows.length };
  return {
    resolvedMode: 'sort',
    depth: 'standard',
    rows,
    summary: { best: empty, average: empty, worst: empty },
  };
}

describe('resolveCompareTarget', () => {
  const files: WorkspaceFile[] = [
    { id: 'f1', name: 'my-sort.oren', content: 'x = 1', createdAt: 1, updatedAt: 1 },
  ];

  it('resolves workspace files with auto mode', () => {
    const resolved = resolveCompareTarget(encodeFileTarget('f1'), files);
    expect(resolved).toEqual({
      key: 'file:f1',
      name: 'my-sort.oren',
      code: 'x = 1',
      mode: 'auto',
    });
  });

  it('resolves presets with their default mode', () => {
    const resolved = resolveCompareTarget(encodePresetTarget('linear-search'), files);
    expect(resolved?.name).toBe('linear-search.oren');
    expect(resolved?.mode).toBe('search-unsorted');
  });

  it('returns null for deleted or unknown targets', () => {
    expect(resolveCompareTarget(encodeFileTarget('missing'), files)).toBeNull();
    expect(resolveCompareTarget(encodePresetTarget('missing'), files)).toBeNull();
    expect(resolveCompareTarget('invalid-key', files)).toBeNull();
  });
});

describe('formatRatio', () => {
  it('formats A / B ratios cleanly across scales', () => {
    expect(formatRatio(100, 100, 'ops')).toBe('1.00x');
    expect(formatRatio(142, 10, 'ops')).toBe('14.2x');
    expect(formatRatio(1500, 10, 'ops')).toBe('150x');
    expect(formatRatio(10, 100, 'ops')).toBe('0.10x');
  });

  it('returns em dash for null, zero, or noisy sub-0.01 ms values', () => {
    expect(formatRatio(null, 10, 'ops')).toBe('—');
    expect(formatRatio(10, 0, 'ops')).toBe('—');
    expect(formatRatio(0.005, 0.02, 'ms')).toBe('—');
    expect(formatRatio(0.05, 0.02, 'ms')).toBe('2.50x');
  });
});

describe('buildCompareRows', () => {
  it('aligns rows by n using a Map even when sizes differ', () => {
    const resultA = makeResult([makeRow(10, 50, 0.1), makeRow(20, 200, 0.4), makeRow(30, 0, 0, true)]);
    const resultB = makeResult([makeRow(20, 100, 0.2), makeRow(10, 50, 0.1), makeRow(40, 160, 0.3)]);
    const rows = buildCompareRows(resultA, resultB, 'average', 'ops');

    expect(rows.map((r) => r.n)).toEqual([10, 20, 30, 40]);
    expect(rows[0]?.ratio).toBe('1.00x');
    expect(rows[1]?.ratio).toBe('2.00x');
    expect(rows[2]?.cappedA).toBe(true);
    expect(rows[2]?.ratio).toBe('—');
    expect(rows[3]?.valueA).toBeNull();
    expect(rows[3]?.valueB).toBe(160);
    expect(rows[3]?.ratio).toBe('—');
  });
});

describe('pickLargestUncapped', () => {
  it('returns the largest uncapped n or null if all sizes are capped', () => {
    const res = makeResult([makeRow(10, 20, 0.05), makeRow(50, 100, 0.2), makeRow(100, 0, 0, true)]);
    expect(pickLargestUncapped(res, 'average')).toEqual({ n: 50, ops: 100, durationMs: 0.2 });

    const allCapped = makeResult([makeRow(10, 0, 0, true), makeRow(50, 0, 0, true)]);
    expect(pickLargestUncapped(allCapped, 'average')).toBeNull();
  });
});

describe('buildCompareChartData', () => {
  it('computes safe positive logDomain when values include 0 and null', () => {
    const rows = [
      { n: 10, valueA: 0, valueB: 0.02, cappedA: false, cappedB: false, ratio: '—' },
      { n: 50, valueA: null, valueB: 1.5, cappedA: true, cappedB: false, ratio: '—' },
    ];
    const { chartData, logDomain } = buildCompareChartData(rows, 'ms', 'log');
    expect(chartData[0]?.a).toBeGreaterThan(0);
    expect(chartData[1]?.a).toBeNull();
    expect(logDomain[0]).toBeGreaterThan(0);
    expect(logDomain[1]).toBeGreaterThan(logDomain[0]);
  });
});
