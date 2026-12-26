export type BigOClass = 'O(1)' | 'O(log n)' | 'O(n)' | 'O(n log n)' | 'O(n^2)' | 'O(n^3)';

export const BIG_O_CLASSES: readonly BigOClass[] = [
  'O(1)',
  'O(log n)',
  'O(n)',
  'O(n log n)',
  'O(n^2)',
  'O(n^3)',
];

const GROWTH_CLASSES: readonly BigOClass[] = [
  'O(log n)',
  'O(n)',
  'O(n log n)',
  'O(n^2)',
  'O(n^3)',
];

export interface ComplexityPoint {
  readonly n: number;
  readonly ops: number;
  readonly capped?: boolean;
}

export interface BigOFitResult {
  readonly bigO: BigOClass | null;
  readonly rSquared: number;
  readonly validPoints: number;
}

export interface ReferenceCurveSeries {
  readonly bigO: BigOClass;
  readonly values: readonly { readonly n: number; readonly value: number }[];
}

interface CandidateScore {
  readonly cls: BigOClass;
  readonly rSquared: number;
  readonly ratioCv: number;
}

export function evalBasis(cls: BigOClass, n: number): number {
  const safeN = Math.max(1, n);
  const logN = Math.log2(Math.max(2, safeN));
  switch (cls) {
    case 'O(1)':
      return 1;
    case 'O(log n)':
      return logN;
    case 'O(n)':
      return safeN;
    case 'O(n log n)':
      return safeN * logN;
    case 'O(n^2)':
      return safeN * safeN;
    case 'O(n^3)':
      return safeN * safeN * safeN;
  }
}

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

function coeffOfVariation(values: readonly number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  if (avg === 0) return Number.POSITIVE_INFINITY;
  let sq = 0;
  for (const v of values) {
    const diff = v - avg;
    sq += diff * diff;
  }
  return Math.sqrt(sq / values.length) / Math.abs(avg);
}

function fitLinearWithIntercept(
  xs: readonly number[],
  ys: readonly number[],
): { readonly slope: number; readonly intercept: number; readonly rSquared: number } | null {
  const xMean = mean(xs);
  const yMean = mean(ys);
  let sxx = 0;
  let sxy = 0;
  let sst = 0;

  for (let i = 0; i < xs.length; i += 1) {
    const dx = xs[i] - xMean;
    const dy = ys[i] - yMean;
    sxx += dx * dx;
    sxy += dx * dy;
    sst += dy * dy;
  }

  if (sxx === 0 || sst === 0) return null;
  const slope = sxy / sxx;
  if (slope <= 0) return null;
  const intercept = yMean - slope * xMean;

  let sse = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const pred = slope * xs[i] + intercept;
    const err = ys[i] - pred;
    sse += err * err;
  }
  const rSquared = 1 - sse / sst;
  if (!Number.isFinite(rSquared)) return null;
  return { slope, intercept, rSquared };
}

export function fitBigO(points: readonly ComplexityPoint[]): BigOFitResult {
  const valid = points.filter((p) => !p.capped && Number.isFinite(p.ops));
  if (valid.length < 2) {
    return { bigO: null, rSquared: 0, validPoints: valid.length };
  }

  const ys = valid.map((p) => p.ops);
  const yAvg = mean(ys);
  const ySpread = Math.max(...ys) - Math.min(...ys);
  if (yAvg === 0 || ySpread <= 2 || coeffOfVariation(ys) < 0.08) {
    return { bigO: 'O(1)', rSquared: 1, validPoints: valid.length };
  }

  const scores: CandidateScore[] = [];
  for (const cls of GROWTH_CLASSES) {
    const xs = valid.map((p) => evalBasis(cls, p.n));
    const fit = fitLinearWithIntercept(xs, ys);
    if (fit === null) continue;

    const ratios: number[] = [];
    for (let i = 0; i < valid.length; i += 1) {
      if (ys[i] > 0 && xs[i] > 0) {
        ratios.push(ys[i] / xs[i]);
      }
    }
    const ratioCv = ratios.length >= 2 ? coeffOfVariation(ratios) : Number.POSITIVE_INFINITY;
    scores.push({ cls, rSquared: fit.rSquared, ratioCv });
  }

  if (scores.length === 0) {
    return { bigO: null, rSquared: 0, validPoints: valid.length };
  }

  let bestR2 = Number.NEGATIVE_INFINITY;
  for (const s of scores) {
    if (s.rSquared > bestR2) bestR2 = s.rSquared;
  }

  const contenders = scores.filter((s) => bestR2 - s.rSquared <= 0.003);
  contenders.sort((a, b) => {
    if (Math.abs(a.ratioCv - b.ratioCv) > 1e-6) return a.ratioCv - b.ratioCv;
    return b.rSquared - a.rSquared;
  });

  const winner = contenders[0];
  return {
    bigO: winner.cls,
    rSquared: Math.max(0, Math.min(1, winner.rSquared)),
    validPoints: valid.length,
  };
}

export function buildReferenceCurves(
  points: readonly ComplexityPoint[],
  classes: readonly BigOClass[] = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'],
): readonly ReferenceCurveSeries[] {
  const valid = points.filter((p) => !p.capped && p.ops > 0);
  return classes.map((cls) => {
    let numerator = 0;
    let denominator = 0;
    for (const p of valid) {
      const f = evalBasis(cls, p.n);
      numerator += p.ops * f;
      denominator += f * f;
    }
    const scale = denominator > 0 && numerator > 0 ? numerator / denominator : 1;
    const values = points.map((p) => ({
      n: p.n,
      value: Math.max(0.1, scale * evalBasis(cls, p.n)),
    }));
    return { bigO: cls, values };
  });
}
