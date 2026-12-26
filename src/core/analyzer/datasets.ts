import { type AlgorithmMode } from '../presets/presets';

export type BenchmarkDepth = 'fast' | 'standard' | 'deep';

export const ABSENT_TARGET = -999_999;

const SORT_SIZES: Readonly<Record<BenchmarkDepth, readonly number[]>> = {
  fast: [10, 20, 40, 60, 80, 120, 160],
  standard: [10, 25, 50, 100, 200, 350, 500],
  deep: [20, 50, 100, 200, 400, 700, 1000],
};

const SEARCH_SIZES: Readonly<Record<BenchmarkDepth, readonly number[]>> = {
  fast: [16, 32, 64, 128, 256, 512, 1024],
  standard: [16, 64, 128, 256, 512, 1024, 2000],
  deep: [32, 128, 256, 512, 1024, 2500, 5000],
};

/** Mulberry32 deterministic PRNG returning values in [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function getBenchmarkSizes(mode: AlgorithmMode, depth: BenchmarkDepth): readonly number[] {
  return mode === 'sort' ? SORT_SIZES[depth] : SEARCH_SIZES[depth];
}

function normalizeRange(min: number, max: number): { readonly low: number; readonly high: number } {
  const low = Math.round(Math.min(min, max));
  const high = Math.round(Math.max(min, max));
  return { low, high };
}

function buildLinspace(size: number, min: number, max: number): number[] {
  if (size <= 0) return [];
  const { low, high } = normalizeRange(min, max);
  if (size === 1) return [low];
  const span = high - low;
  const arr: number[] = new Array<number>(size);
  for (let i = 0; i < size; i += 1) {
    arr[i] = low + Math.round((span * i) / (size - 1));
  }
  return arr;
}

export function generateSortedArray(size: number, min = 1, max = size): number[] {
  return buildLinspace(size, min, max);
}

export function generateReversedArray(size: number, min = 1, max = size): number[] {
  return buildLinspace(size, min, max).reverse();
}

export function generateRandomArray(
  size: number,
  seed: number,
  min = 1,
  max = Math.max(size, 10),
): number[] {
  if (size <= 0) return [];
  const { low, high } = normalizeRange(min, max);
  const rng = createRng(seed);
  const range = high - low + 1;
  const arr: number[] = new Array<number>(size);
  for (let i = 0; i < size; i += 1) {
    arr[i] = low + Math.floor(rng() * range);
  }
  return arr;
}

export function generateNearlySortedArray(
  size: number,
  seed: number,
  min = 1,
  max = size,
): number[] {
  const arr = buildLinspace(size, min, max);
  if (size < 2) return arr;
  const rng = createRng(seed);
  const swaps = Math.max(1, Math.floor(size * 0.08));
  for (let s = 0; s < swaps; s += 1) {
    const i = Math.floor(rng() * size);
    const offset = Math.max(1, Math.min(3, size - 1));
    const j = Math.min(size - 1, Math.max(0, i + (rng() < 0.5 ? -offset : offset)));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function shuffleInPlace(arr: number[], seed: number): number[] {
  const rng = createRng(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export interface SearchCaseInputs {
  readonly array: number[];
  readonly bestTarget: number;
  readonly averageTargets: readonly number[];
  readonly worstTarget: number;
}

export function getSearchCaseInputs(
  n: number,
  mode: 'search-unsorted' | 'search-sorted',
): SearchCaseInputs {
  const base = generateSortedArray(n, 1, n);
  const array = mode === 'search-sorted' ? base : shuffleInPlace(base, 7919 + n);
  const midOneBased = Math.floor((1 + n) / 2);
  const bestTarget = mode === 'search-sorted' ? array[midOneBased - 1] : array[0];

  const rng = createRng(1000 + n);
  const averageTargets: number[] = [];
  const sampleCount = 15;
  for (let i = 0; i < sampleCount; i += 1) {
    const idx = Math.floor(rng() * n);
    averageTargets.push(array[idx]);
  }

  return {
    array,
    bestTarget,
    averageTargets,
    worstTarget: ABSENT_TARGET,
  };
}
