import { type AnalysisResult, type SizeRow } from '../../core/analyzer/analyzer';
import { getPresetById, type AlgorithmMode } from '../../core/presets/presets';
import { type WorkspaceFile } from '../../core/workspace/workspace';
import { type CompareResultPayload } from '../../worker/protocol';

export type CompareCaseKey = 'best' | 'average' | 'worst';
export type CompareMetric = 'ops' | 'ms';
export type CompareScale = 'linear' | 'log';

export interface ResolvedCompareTarget {
  readonly key: string;
  readonly name: string;
  readonly code: string;
  readonly mode: AlgorithmMode | 'auto';
}

export interface CompareSnapshot {
  readonly nameA: string;
  readonly nameB: string;
  readonly payload: CompareResultPayload;
}

export interface CompareRow {
  readonly n: number;
  readonly valueA: number | null;
  readonly valueB: number | null;
  readonly cappedA: boolean;
  readonly cappedB: boolean;
  readonly ratio: string;
}

export interface LargestPoint {
  readonly n: number;
  readonly ops: number;
  readonly durationMs: number;
}

export interface CompareChartPoint {
  readonly n: number;
  readonly a: number | null;
  readonly b: number | null;
}

export function encodeFileTarget(id: string): string {
  return `file:${id}`;
}

export function encodePresetTarget(id: string): string {
  return `preset:${id}`;
}

export function resolveCompareTarget(
  key: string,
  files: readonly WorkspaceFile[],
): ResolvedCompareTarget | null {
  if (key.startsWith('file:')) {
    const id = key.slice(5);
    const file = files.find((f) => f.id === id);
    if (file === undefined) return null;
    return { key, name: file.name, code: file.content, mode: 'auto' };
  }
  if (key.startsWith('preset:')) {
    const id = key.slice(7);
    const preset = getPresetById(id);
    if (preset === undefined) return null;
    return { key, name: preset.fileName, code: preset.code, mode: preset.defaultMode };
  }
  return null;
}

export function formatCategoryLabel(mode: AlgorithmMode): 'Sort' | 'Search' {
  return mode === 'sort' ? 'Sort' : 'Search';
}

export function formatDurationMs(ms: number): string {
  if (ms > 0 && ms < 0.01) return '< 0.01 ms';
  return `${ms.toFixed(2)} ms`;
}

export function formatMetricCell(
  value: number | null,
  capped: boolean,
  metric: CompareMetric,
): string {
  if (capped) return 'cap';
  if (value === null) return '—';
  if (metric === 'ops') return value.toLocaleString();
  if (value > 0 && value < 0.01) return '< 0.01';
  return value.toFixed(2);
}

export function formatRatio(
  a: number | null,
  b: number | null,
  metric: CompareMetric,
): string {
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) {
    return '—';
  }
  const minValid = metric === 'ms' ? 0.01 : 1;
  if (a < minValid || b < minValid) {
    return '—';
  }
  const r = a / b;
  if (r >= 100) return `${Math.round(r)}x`;
  if (r >= 10) return `${r.toFixed(1)}x`;
  return `${r.toFixed(2)}x`;
}

export function buildCompareRows(
  resultA: AnalysisResult,
  resultB: AnalysisResult,
  caseKey: CompareCaseKey,
  metric: CompareMetric,
): readonly CompareRow[] {
  const mapA = new Map<number, SizeRow>(resultA.rows.map((r) => [r.n, r]));
  const mapB = new Map<number, SizeRow>(resultB.rows.map((r) => [r.n, r]));
  const sizes = Array.from(new Set([...mapA.keys(), ...mapB.keys()])).sort((x, y) => x - y);

  return sizes.map((n) => {
    const mA = mapA.get(n)?.[caseKey];
    const mB = mapB.get(n)?.[caseKey];
    const cappedA = mA !== undefined ? mA.capped : false;
    const cappedB = mB !== undefined ? mB.capped : false;
    const valueA = mA !== undefined && !mA.capped ? (metric === 'ops' ? mA.ops : mA.durationMs) : null;
    const valueB = mB !== undefined && !mB.capped ? (metric === 'ops' ? mB.ops : mB.durationMs) : null;
    const ratio = cappedA || cappedB ? '—' : formatRatio(valueA, valueB, metric);
    return { n, valueA, valueB, cappedA, cappedB, ratio };
  });
}

export function pickLargestUncapped(
  result: AnalysisResult,
  caseKey: CompareCaseKey,
): LargestPoint | null {
  for (let i = result.rows.length - 1; i >= 0; i -= 1) {
    const row = result.rows[i];
    if (row !== undefined && !row[caseKey].capped) {
      return {
        n: row.n,
        ops: row[caseKey].ops,
        durationMs: row[caseKey].durationMs,
      };
    }
  }
  return null;
}

export function buildCompareChartData(
  rows: readonly CompareRow[],
  metric: CompareMetric,
  scale: CompareScale,
): { readonly chartData: readonly CompareChartPoint[]; readonly logDomain: [number, number] } {
  const floorVal = metric === 'ms' ? 0.001 : 0.1;
  let minPos = Number.POSITIVE_INFINITY;
  let maxPos = 0;

  const chartData = rows.map((row) => {
    const mapValue = (val: number | null): number | null => {
      if (val === null || !Number.isFinite(val)) return null;
      if (scale === 'log') {
        const clamped = Math.max(floorVal, val);
        minPos = Math.min(minPos, clamped);
        maxPos = Math.max(maxPos, clamped);
        return clamped;
      }
      if (val > 0) {
        minPos = Math.min(minPos, val);
        maxPos = Math.max(maxPos, val);
      }
      return Number(val.toFixed(3));
    };

    return {
      n: row.n,
      a: mapValue(row.valueA),
      b: mapValue(row.valueB),
    };
  });

  if (!Number.isFinite(minPos) || maxPos <= 0) {
    return { chartData, logDomain: [floorVal, floorVal * 10] };
  }
  const safeMin = Math.max(floorVal, minPos * 0.8);
  const safeMax = Math.max(safeMin * 2, maxPos * 1.15);
  return { chartData, logDomain: [safeMin, safeMax] };
}
