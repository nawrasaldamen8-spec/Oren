import { type Program } from '../language/ast';
import { OrenSyntaxError } from '../language/lexer';
import { findTargetReference } from '../language/ast';
import { parse } from '../language/parser';
import { runProgram } from '../interpreter/interpreter';
import { type ExecutionError, type SafetyLimits } from '../interpreter/types';
import { type AlgorithmMode } from '../presets/presets';
import { fitBigO, type BigOClass } from './bigO';
import {
  generateRandomArray,
  generateReversedArray,
  generateSortedArray,
  getBenchmarkSizes,
  getSearchCaseInputs,
  type BenchmarkDepth,
} from './datasets';

export type CaseDistributionLabel =
  | 'Sorted'
  | 'Random'
  | 'Reversed'
  | 'Best Pos'
  | 'Present'
  | 'Absent';

export interface CaseMeasurement {
  readonly ops: number;
  readonly comparisons: number;
  readonly writes: number;
  readonly durationMs: number;
  readonly capped: boolean;
  readonly distribution: CaseDistributionLabel;
}

export interface SizeRow {
  readonly n: number;
  readonly best: CaseMeasurement;
  readonly average: CaseMeasurement;
  readonly worst: CaseMeasurement;
}

export interface CaseSummary {
  readonly bigO: BigOClass | null;
  readonly rSquared: number;
  readonly distribution: CaseDistributionLabel;
  readonly validPoints: number;
}

export interface AnalysisResult {
  readonly resolvedMode: AlgorithmMode;
  readonly depth: BenchmarkDepth;
  readonly rows: readonly SizeRow[];
  readonly summary: {
    readonly best: CaseSummary;
    readonly average: CaseSummary;
    readonly worst: CaseSummary;
  };
  readonly error?: ExecutionError;
}

export interface AnalyzeOptions {
  readonly mode: AlgorithmMode | 'auto';
  readonly depth: BenchmarkDepth;
  readonly limits?: Partial<SafetyLimits>;
}

type SortDistribution = 'Sorted' | 'Random' | 'Reversed';
const SORT_DISTRIBUTIONS: readonly SortDistribution[] = ['Sorted', 'Random', 'Reversed'];
const RANDOM_SEEDS: readonly number[] = [101, 211, 307, 401, 509];

function makeCappedMeasurement(distribution: CaseDistributionLabel): CaseMeasurement {
  return { ops: 0, comparisons: 0, writes: 0, durationMs: 0, capped: true, distribution };
}

export function makeEmptyResult(resolvedMode: AlgorithmMode, depth: BenchmarkDepth, error: ExecutionError): AnalysisResult {
  const emptySummary = (distribution: CaseDistributionLabel): CaseSummary => ({
    bigO: null,
    rSquared: 0,
    distribution,
    validPoints: 0,
  });
  return {
    resolvedMode,
    depth,
    rows: [],
    summary:
      resolvedMode === 'sort'
        ? {
            best: emptySummary('Sorted'),
            average: emptySummary('Random'),
            worst: emptySummary('Reversed'),
          }
        : {
            best: emptySummary('Best Pos'),
            average: emptySummary('Present'),
            worst: emptySummary('Absent'),
          },
    error,
  };
}

function isSoftCap(capped: boolean, error: ExecutionError | undefined): boolean {
  return capped || error?.code === 'recursion-limit';
}

function runSingleCase(
  program: Program,
  array: readonly number[],
  target: number | undefined,
  distribution: CaseDistributionLabel,
  limits?: Partial<SafetyLimits>,
): { readonly measurement: CaseMeasurement; readonly fatalError?: ExecutionError } {
  const res = runProgram(program, { array, target, mode: 'benchmark', limits });
  if (isSoftCap(res.capped, res.error)) {
    return { measurement: makeCappedMeasurement(distribution) };
  }
  if (res.error !== undefined) {
    return { measurement: makeCappedMeasurement(distribution), fatalError: res.error };
  }
  return {
    measurement: {
      ops: res.ops.totalOps,
      comparisons: res.ops.comparisons,
      writes: res.ops.swaps + res.ops.arrayWrites,
      durationMs: res.durationMs,
      capped: false,
      distribution,
    },
  };
}

function runAveragedCases(
  program: Program,
  inputs: readonly { readonly array: readonly number[]; readonly target?: number }[],
  distribution: CaseDistributionLabel,
  limits?: Partial<SafetyLimits>,
): { readonly measurement: CaseMeasurement; readonly fatalError?: ExecutionError } {
  let opsSum = 0;
  let cmpSum = 0;
  let writeSum = 0;
  let durSum = 0;

  for (const input of inputs) {
    const res = runProgram(program, {
      array: input.array,
      target: input.target,
      mode: 'benchmark',
      limits,
    });
    if (isSoftCap(res.capped, res.error)) {
      return { measurement: makeCappedMeasurement(distribution) };
    }
    if (res.error !== undefined) {
      return { measurement: makeCappedMeasurement(distribution), fatalError: res.error };
    }
    opsSum += res.ops.totalOps;
    cmpSum += res.ops.comparisons;
    writeSum += res.ops.swaps + res.ops.arrayWrites;
    durSum += res.durationMs;
  }

  const count = inputs.length;
  return {
    measurement: {
      ops: Math.round(opsSum / count),
      comparisons: Math.round(cmpSum / count),
      writes: Math.round(writeSum / count),
      durationMs: durSum / count,
      capped: false,
      distribution,
    },
  };
}

function compareDistributions(
  a: readonly CaseMeasurement[],
  b: readonly CaseMeasurement[],
): number {
  const aCapped = a.filter((m) => m.capped).length;
  const bCapped = b.filter((m) => m.capped).length;
  if (aCapped !== bCapped) return aCapped - bCapped;

  for (let i = a.length - 1; i >= 0; i -= 1) {
    if (!a[i].capped && !b[i].capped) {
      return a[i].ops - b[i].ops;
    }
  }
  return 0;
}

function buildSummary(
  rows: readonly SizeRow[],
  pick: (row: SizeRow) => CaseMeasurement,
  distribution: CaseDistributionLabel,
): CaseSummary {
  const fit = fitBigO(rows.map((r) => {
    const m = pick(r);
    return { n: r.n, ops: m.ops, capped: m.capped };
  }));
  return {
    bigO: fit.bigO,
    rSquared: fit.rSquared,
    distribution,
    validPoints: fit.validPoints,
  };
}

function analyzeSort(
  program: Program,
  depth: BenchmarkDepth,
  limits?: Partial<SafetyLimits>,
): AnalysisResult {
  const sizes = getBenchmarkSizes('sort', depth);
  const series: Record<SortDistribution, CaseMeasurement[]> = {
    Sorted: [],
    Random: [],
    Reversed: [],
  };
  const cappedFlags: Record<SortDistribution, boolean> = {
    Sorted: false,
    Random: false,
    Reversed: false,
  };

  for (const n of sizes) {
    for (const dist of SORT_DISTRIBUTIONS) {
      if (cappedFlags[dist]) {
        series[dist].push(makeCappedMeasurement(dist));
        continue;
      }

      const outcome =
        dist === 'Sorted'
          ? runSingleCase(program, generateSortedArray(n), undefined, dist, limits)
          : dist === 'Reversed'
            ? runSingleCase(program, generateReversedArray(n), undefined, dist, limits)
            : runAveragedCases(
                program,
                RANDOM_SEEDS.map((seed) => ({ array: generateRandomArray(n, seed + n) })),
                dist,
                limits,
              );

      if (outcome.fatalError !== undefined) {
        return makeEmptyResult('sort', depth, outcome.fatalError);
      }
      if (outcome.measurement.capped) cappedFlags[dist] = true;
      series[dist].push(outcome.measurement);
    }
  }

  const ranked = [...SORT_DISTRIBUTIONS].sort((a, b) => compareDistributions(series[a], series[b]));
  const bestDist = ranked[0];
  const worstDist = ranked[ranked.length - 1];
  const avgDist: SortDistribution = 'Random';

  const rows: SizeRow[] = sizes.map((n, idx) => ({
    n,
    best: series[bestDist][idx],
    average: series[avgDist][idx],
    worst: series[worstDist][idx],
  }));

  return {
    resolvedMode: 'sort',
    depth,
    rows,
    summary: {
      best: buildSummary(rows, (r) => r.best, bestDist),
      average: buildSummary(rows, (r) => r.average, avgDist),
      worst: buildSummary(rows, (r) => r.worst, worstDist),
    },
  };
}

function analyzeSearch(
  program: Program,
  mode: 'search-unsorted' | 'search-sorted',
  depth: BenchmarkDepth,
  limits?: Partial<SafetyLimits>,
): AnalysisResult {
  const sizes = getBenchmarkSizes(mode, depth);
  const rows: SizeRow[] = [];
  let bestCapped = false;
  let avgCapped = false;
  let worstCapped = false;

  for (const n of sizes) {
    const inputs = getSearchCaseInputs(n, mode);

    const bestOutcome = bestCapped
      ? { measurement: makeCappedMeasurement('Best Pos') }
      : runSingleCase(program, inputs.array, inputs.bestTarget, 'Best Pos', limits);
    if (bestOutcome.fatalError !== undefined) return makeEmptyResult(mode, depth, bestOutcome.fatalError);
    if (bestOutcome.measurement.capped) bestCapped = true;

    const avgOutcome = avgCapped
      ? { measurement: makeCappedMeasurement('Present') }
      : runAveragedCases(
          program,
          inputs.averageTargets.map((target) => ({ array: inputs.array, target })),
          'Present',
          limits,
        );
    if (avgOutcome.fatalError !== undefined) return makeEmptyResult(mode, depth, avgOutcome.fatalError);
    if (avgOutcome.measurement.capped) avgCapped = true;

    const worstOutcome = worstCapped
      ? { measurement: makeCappedMeasurement('Absent') }
      : runSingleCase(program, inputs.array, inputs.worstTarget, 'Absent', limits);
    if (worstOutcome.fatalError !== undefined) return makeEmptyResult(mode, depth, worstOutcome.fatalError);
    if (worstOutcome.measurement.capped) worstCapped = true;

    rows.push({
      n,
      best: bestOutcome.measurement,
      average: avgOutcome.measurement,
      worst: worstOutcome.measurement,
    });
  }

  return {
    resolvedMode: mode,
    depth,
    rows,
    summary: {
      best: buildSummary(rows, (r) => r.best, 'Best Pos'),
      average: buildSummary(rows, (r) => r.average, 'Present'),
      worst: buildSummary(rows, (r) => r.worst, 'Absent'),
    },
  };
}

export function analyzeProgram(program: Program, options: AnalyzeOptions): AnalysisResult {
  const resolvedMode: AlgorithmMode =
    options.mode === 'auto'
      ? findTargetReference(program)
        ? 'search-sorted'
        : 'sort'
      : options.mode;

  if (resolvedMode === 'sort') {
    return analyzeSort(program, options.depth, options.limits);
  }
  return analyzeSearch(program, resolvedMode, options.depth, options.limits);
}

export function analyzeSource(source: string, options: AnalyzeOptions): AnalysisResult {
  try {
    const program = parse(source);
    return analyzeProgram(program, options);
  } catch (err) {
    if (err instanceof OrenSyntaxError) {
      const fallbackMode: AlgorithmMode = options.mode === 'auto' ? 'sort' : options.mode;
      return makeEmptyResult(fallbackMode, options.depth, {
        message: err.message,
        line: err.line,
        column: err.column,
        code: 'syntax',
      });
    }
    throw err;
  }
}
