import { describe, expect, it } from 'vitest';
import { getPresetById } from '../../presets/presets';
import { analyzeSource } from '../analyzer';
import { buildReferenceCurves, fitBigO, type ComplexityPoint } from '../bigO';
import {
  ABSENT_TARGET,
  createRng,
  generateNearlySortedArray,
  generateRandomArray,
  generateReversedArray,
  generateSortedArray,
  getSearchCaseInputs,
} from '../datasets';

function presetCode(id: string): string {
  const preset = getPresetById(id);
  if (preset === undefined) throw new Error(`Missing preset '${id}'`);
  return preset.code;
}

describe('datasets — deterministic PRNG and generators', () => {
  it('Mulberry32 produces identical sequences for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('generates sorted, reversed, random, and nearly sorted arrays with non-negative defaults', () => {
    expect(generateSortedArray(5)).toEqual([1, 2, 3, 4, 5]);
    expect(generateReversedArray(5)).toEqual([5, 4, 3, 2, 1]);

    const r1 = generateRandomArray(10, 77);
    const r2 = generateRandomArray(10, 77);
    expect(r1).toEqual(r2);
    expect(r1.every((v) => v >= 0)).toBe(true);

    const nearly = generateNearlySortedArray(20, 99);
    expect(nearly).toHaveLength(20);
    expect(nearly.every((v) => v >= 0)).toBe(true);

    const search = getSearchCaseInputs(10, 'search-sorted');
    expect(search.array).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(search.bestTarget).toBe(5);
    expect(search.worstTarget).toBe(ABSENT_TARGET);
    expect(search.averageTargets).toHaveLength(15);
  });
});

describe('bigO — regression and edge cases', () => {
  it('detects O(1) constant series', () => {
    const points: ComplexityPoint[] = [
      { n: 10, ops: 5 },
      { n: 50, ops: 5 },
      { n: 200, ops: 6 },
      { n: 1000, ops: 5 },
    ];
    expect(fitBigO(points).bigO).toBe('O(1)');
  });

  it('returns null when fewer than 2 uncapped points exist', () => {
    const points: ComplexityPoint[] = [
      { n: 10, ops: 20 },
      { n: 100, ops: 0, capped: true },
    ];
    expect(fitBigO(points).bigO).toBeNull();
  });

  it('excludes capped points from regression fit', () => {
    const points: ComplexityPoint[] = [
      { n: 10, ops: 100 },
      { n: 20, ops: 400 },
      { n: 40, ops: 1600 },
      { n: 80, ops: 6400 },
      { n: 160, ops: 0, capped: true },
    ];
    expect(fitBigO(points).bigO).toBe('O(n^2)');
  });

  it('rejects strictly decreasing curves (slope <= 0)', () => {
    const points: ComplexityPoint[] = [
      { n: 10, ops: 1000 },
      { n: 50, ops: 500 },
      { n: 200, ops: 100 },
    ];
    expect(fitBigO(points).bigO).toBeNull();
  });

  it('builds strictly positive anchored reference curves', () => {
    const points: ComplexityPoint[] = [
      { n: 10, ops: 10 },
      { n: 50, ops: 50 },
      { n: 100, ops: 100 },
    ];
    const curves = buildReferenceCurves(points);
    expect(curves.length).toBeGreaterThanOrEqual(5);
    for (const c of curves) {
      expect(c.values).toHaveLength(3);
      expect(c.values.every((pt) => pt.value > 0 && Number.isFinite(pt.value))).toBe(true);
    }
  });
});

describe('analyzer — all 7 canonical presets Big-O accuracy', () => {
  it('classifies Bubble Sort as O(n) / O(n^2) / O(n^2)', () => {
    const res = analyzeSource(presetCode('bubble-sort'), { mode: 'sort', depth: 'standard' });
    expect(res.error).toBeUndefined();
    expect(res.rows).toHaveLength(7);
    expect(res.summary.best.bigO).toBe('O(n)');
    expect(res.summary.best.distribution).toBe('Sorted');
    expect(res.summary.average.bigO).toBe('O(n^2)');
    expect(res.summary.worst.bigO).toBe('O(n^2)');
    expect(res.summary.worst.distribution).toBe('Reversed');
  });

  it('classifies Insertion Sort as O(n) / O(n^2) / O(n^2)', () => {
    const res = analyzeSource(presetCode('insertion-sort'), { mode: 'sort', depth: 'standard' });
    expect(res.error).toBeUndefined();
    expect(res.summary.best.bigO).toBe('O(n)');
    expect(res.summary.average.bigO).toBe('O(n^2)');
    expect(res.summary.worst.bigO).toBe('O(n^2)');
  });

  it('classifies Selection Sort as O(n^2) / O(n^2) / O(n^2)', () => {
    const res = analyzeSource(presetCode('selection-sort'), { mode: 'sort', depth: 'standard' });
    expect(res.error).toBeUndefined();
    expect(res.summary.best.bigO).toBe('O(n^2)');
    expect(res.summary.average.bigO).toBe('O(n^2)');
    expect(res.summary.worst.bigO).toBe('O(n^2)');
  });

  it('classifies Merge Sort as O(n log n) / O(n log n) / O(n log n)', () => {
    const res = analyzeSource(presetCode('merge-sort'), { mode: 'sort', depth: 'standard' });
    expect(res.error).toBeUndefined();
    expect(res.summary.best.bigO).toBe('O(n log n)');
    expect(res.summary.average.bigO).toBe('O(n log n)');
    expect(res.summary.worst.bigO).toBe('O(n log n)');
  });

  it('classifies Quick Sort (Lomuto) cleanly on standard and handles recursion limit 500 on deep', () => {
    const std = analyzeSource(presetCode('quick-sort'), { mode: 'sort', depth: 'standard' });
    expect(std.error).toBeUndefined();
    expect(std.summary.best.bigO).toBe('O(n log n)');
    expect(std.summary.average.bigO).toBe('O(n log n)');
    expect(std.summary.worst.bigO).toBe('O(n^2)');
    expect(['Sorted', 'Reversed']).toContain(std.summary.worst.distribution);

    const deep = analyzeSource(presetCode('quick-sort'), { mode: 'sort', depth: 'deep' });
    expect(deep.error).toBeUndefined();
    expect(deep.rows.some((r) => r.worst.capped)).toBe(true);
    expect(deep.summary.worst.bigO).toBe('O(n^2)');
    expect(deep.summary.average.bigO).toBe('O(n log n)');
  });

  it('classifies Linear Search as O(1) / O(n) / O(n)', () => {
    const res = analyzeSource(presetCode('linear-search'), { mode: 'search-unsorted', depth: 'standard' });
    expect(res.error).toBeUndefined();
    expect(res.summary.best.bigO).toBe('O(1)');
    expect(res.summary.average.bigO).toBe('O(n)');
    expect(res.summary.worst.bigO).toBe('O(n)');
  });

  it('classifies Binary Search as O(1) / O(log n) / O(log n)', () => {
    const res = analyzeSource(presetCode('binary-search'), { mode: 'search-sorted', depth: 'standard' });
    expect(res.error).toBeUndefined();
    expect(res.summary.best.bigO).toBe('O(1)');
    expect(res.summary.average.bigO).toBe('O(log n)');
    expect(res.summary.worst.bigO).toBe('O(log n)');
  });
});

describe('analyzer — auto mode & errors', () => {
  it('resolves auto mode to search-sorted when target is referenced, else sort', () => {
    const bin = analyzeSource(presetCode('binary-search'), { mode: 'auto', depth: 'fast' });
    expect(bin.resolvedMode).toBe('search-sorted');

    const bubble = analyzeSource(presetCode('bubble-sort'), { mode: 'auto', depth: 'fast' });
    expect(bubble.resolvedMode).toBe('sort');
  });

  it('returns AnalysisResult.error cleanly on syntax or runtime errors', () => {
    const syn = analyzeSource('if true\nend', { mode: 'auto', depth: 'fast' });
    expect(syn.error?.code).toBe('syntax');
    expect(syn.rows).toHaveLength(0);

    const rt = analyzeSource('x = A[0]', { mode: 'sort', depth: 'fast' });
    expect(rt.error?.code).toBe('runtime');
    expect(rt.rows).toHaveLength(0);
  });
});
