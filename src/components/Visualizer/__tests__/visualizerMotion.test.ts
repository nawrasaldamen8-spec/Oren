import { describe, expect, it } from 'vitest';
import { type TraceStep } from '../../../core/interpreter/types';
import {
  computeDoneStaggerMs,
  computeMotionDurationMs,
  computeStepMotion,
} from '../visualizerMotion';

function makeStep(
  kind: TraceStep['kind'],
  array: readonly number[],
  indices: readonly number[] = [],
): TraceStep {
  return {
    kind,
    line: 1,
    array,
    indices,
    variables: [],
    callStack: [],
    message: '',
  };
}

describe('computeStepMotion', () => {
  it('returns swap for forward swap with two distinct in-range indices', () => {
    const prev = makeStep('compare', [5, 2, 9], [1, 2]);
    const next = makeStep('swap', [2, 5, 9], [1, 2]);
    expect(computeStepMotion(prev, next, 'forward')).toEqual({ kind: 'swap', a: 1, b: 2 });
  });

  it('returns none for degenerate or out-of-range swap indices', () => {
    const prev = makeStep('compare', [5, 2, 9], [1, 2]);
    expect(computeStepMotion(prev, makeStep('swap', [5, 2, 9], [2, 2]), 'forward')).toEqual({
      kind: 'none',
    });
    expect(computeStepMotion(prev, makeStep('swap', [5, 2, 9], [1, 4]), 'forward')).toEqual({
      kind: 'none',
    });
  });

  it('reverses swap when stepping backward off a swap step', () => {
    const prev = makeStep('swap', [2, 5, 9], [1, 2]);
    const next = makeStep('compare', [5, 2, 9], [1, 2]);
    expect(computeStepMotion(prev, next, 'backward')).toEqual({ kind: 'swap', a: 1, b: 2 });
  });

  it('detects Insertion Sort right-shift A[j + 1] = A[j]', () => {
    const prev = makeStep('compare', [8, 3, 5], [1]);
    const next = makeStep('write', [8, 8, 5], [2]);
    expect(computeStepMotion(prev, next, 'forward')).toEqual({
      kind: 'shift',
      from: 1,
      to: 2,
    });
  });

  it('detects left-shift A[j - 1] = A[j]', () => {
    const prev = makeStep('compare', [3, 8, 5], [2]);
    const next = makeStep('write', [8, 8, 5], [1]);
    expect(computeStepMotion(prev, next, 'forward')).toEqual({
      kind: 'shift',
      from: 2,
      to: 1,
    });
  });

  it('classifies key placement write as write, not shift', () => {
    const prev = makeStep('write', [8, 8, 5], [2]);
    const next = makeStep('write', [3, 8, 5], [1]);
    expect(computeStepMotion(prev, next, 'forward')).toEqual({ kind: 'write', index: 1 });
  });

  it('does not trigger a false shift on a no-op write', () => {
    const prev = makeStep('line', [8, 8, 5]);
    const next = makeStep('write', [8, 8, 5], [1]);
    expect(computeStepMotion(prev, next, 'forward')).toEqual({ kind: 'write', index: 1 });
  });

  it('returns write when stepping backward off a write step', () => {
    const prev = makeStep('write', [3, 8, 5], [1]);
    const next = makeStep('write', [8, 8, 5], [2]);
    expect(computeStepMotion(prev, next, 'backward')).toEqual({ kind: 'write', index: 1 });
  });

  it('returns done for forward transition onto done', () => {
    const prev = makeStep('write', [1, 2, 3], [1]);
    const next = makeStep('done', [1, 2, 3]);
    expect(computeStepMotion(prev, next, 'forward')).toEqual({ kind: 'done' });
  });

  it('returns none for jump transitions or missing previous step', () => {
    const prev = makeStep('compare', [5, 2, 9], [1, 2]);
    const next = makeStep('swap', [2, 5, 9], [1, 2]);
    expect(computeStepMotion(prev, next, 'jump')).toEqual({ kind: 'none' });
    expect(computeStepMotion(null, next, 'forward')).toEqual({ kind: 'none' });
  });
});

describe('computeMotionDurationMs', () => {
  it('returns 0 in real mode and 260 for manual stepping', () => {
    expect(computeMotionDurationMs('real', true)).toBe(0);
    expect(computeMotionDurationMs('real', false)).toBe(0);
    expect(computeMotionDurationMs(1, false)).toBe(260);
    expect(computeMotionDurationMs(8, false)).toBe(260);
  });

  it('scales cleanly with playback speed while clamped', () => {
    expect(computeMotionDurationMs(0.25, true)).toBe(340);
    expect(computeMotionDurationMs(1, true)).toBe(324);
    expect(computeMotionDurationMs(2, true)).toBe(162);
    expect(computeMotionDurationMs(4, true)).toBe(81);
    expect(computeMotionDurationMs(8, true)).toBe(40);
  });
});

describe('computeDoneStaggerMs', () => {
  it('staggers small arrays up to 64 and disables stagger above 64', () => {
    expect(computeDoneStaggerMs(6, 0)).toBe(0);
    expect(computeDoneStaggerMs(6, 1)).toBe(18);
    expect(computeDoneStaggerMs(6, 2)).toBe(36);
    expect(computeDoneStaggerMs(100, 10)).toBe(0);
    expect(computeDoneStaggerMs(1, 0)).toBe(0);
  });
});
