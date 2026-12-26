import { describe, expect, it } from 'vitest';
import { findTargetReference } from '../../language/ast';
import { parse } from '../../language/parser';
import { PRESETS, getPresetById } from '../../presets/presets';
import { executeSource, runProgram } from '../interpreter';
import { isArrayEvent } from '../types';

const SORT_PRESET_IDS = [
  'bubble-sort',
  'insertion-sort',
  'selection-sort',
  'merge-sort',
  'quick-sort',
] as const;

const SORT_CASES: readonly (readonly number[])[] = [
  [5, 2, 9, 1, 5, 6],
  [1, 2, 3, 4, 5],
  [9, 7, 5, 3, 1],
  [4, 4, 2, 4, 1, 2],
  [42],
];

describe('Oren interpreter — canonical sorting presets', () => {
  for (const id of SORT_PRESET_IDS) {
    const preset = getPresetById(id);
    if (preset === undefined) throw new Error(`Missing preset ${id}`);

    it(`${preset.name} sorts all test cases accurately in trace and benchmark modes`, () => {
      const program = parse(preset.code);
      expect(findTargetReference(program)).toBe(false);

      for (const input of SORT_CASES) {
        const expected = [...input].sort((a, b) => a - b);
        const traced = runProgram(program, { array: input, mode: 'trace' });
        const bench = runProgram(program, { array: input, mode: 'benchmark' });

        expect(traced.error).toBeUndefined();
        expect(bench.error).toBeUndefined();
        expect(traced.array).toEqual(expected);
        expect(bench.array).toEqual(expected);
        expect(traced.ops).toEqual(bench.ops);
        expect(traced.steps?.length).toBeGreaterThan(0);
        expect(bench.steps).toBeUndefined();
      }
    });
  }
});

describe('Oren interpreter — canonical searching presets', () => {
  it('Linear Search returns exact 1-based index or -1', () => {
    const preset = getPresetById('linear-search');
    if (preset === undefined) throw new Error('Missing linear-search');
    const program = parse(preset.code);
    expect(findTargetReference(program)).toBe(true);

    const arr = [14, 7, 23, 9, 42, 18];
    expect(runProgram(program, { array: arr, target: 14, mode: 'trace' }).returnValue).toBe(1);
    expect(runProgram(program, { array: arr, target: 42, mode: 'benchmark' }).returnValue).toBe(5);
    expect(runProgram(program, { array: arr, target: 99, mode: 'benchmark' }).returnValue).toBe(-1);
  });

  it('Binary Search returns exact 1-based index or -1', () => {
    const preset = getPresetById('binary-search');
    if (preset === undefined) throw new Error('Missing binary-search');
    const program = parse(preset.code);
    expect(findTargetReference(program)).toBe(true);

    const arr = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
    expect(runProgram(program, { array: arr, target: 2, mode: 'trace' }).returnValue).toBe(1);
    expect(runProgram(program, { array: arr, target: 23, mode: 'trace' }).returnValue).toBe(6);
    expect(runProgram(program, { array: arr, target: 91, mode: 'benchmark' }).returnValue).toBe(10);
    expect(runProgram(program, { array: arr, target: 100, mode: 'benchmark' }).returnValue).toBe(-1);
    expect(runProgram(program, { array: arr, target: 1, mode: 'benchmark' }).returnValue).toBe(-1);
  });

  it('exposes all 7 presets', () => {
    expect(PRESETS).toHaveLength(7);
  });
});

describe('Oren interpreter — language semantics', () => {
  it('hoists top-level functions and passes arrays by ref, primitives by value', () => {
    const code = `
      x = 10
      mutate(A, x)
      return x

      function mutate(arr, val)
        arr[1] = 99
        val = 500
      end
    `;
    const res = executeSource(code, { array: [1, 2, 3], mode: 'trace' });
    expect(res.error).toBeUndefined();
    expect(res.array).toEqual([99, 2, 3]);
    expect(res.returnValue).toBe(10);
  });

  it('short-circuits and / or to guard 1-based array bounds', () => {
    const code = `
      j = 0
      a = j >= 1 and A[j] > 0
      b = j == 0 or A[j] > 0
      print(a, b)
    `;
    const res = executeSource(code, { array: [1, 2], mode: 'trace' });
    expect(res.error).toBeUndefined();
    expect(res.prints).toEqual(['false true']);
  });

  it('supports for downto, step, continue, break, and self-swap without double-counting ops', () => {
    const code = `
      sum = 0
      for i = 10 downto 2 step 2 do
        if i == 6 then
          continue
        end
        if i == 2 then
          break
        end
        sum = sum + i
      end
      swap(A[1], A[1])
      return sum
    `;
    const res = executeSource(code, { array: [7, 8], mode: 'trace' });
    expect(res.error).toBeUndefined();
    expect(res.returnValue).toBe(22);
    expect(res.array).toEqual([7, 8]);
    expect(res.ops.swaps).toBe(1);
    expect(res.ops.arrayWrites).toBe(0);
    expect(res.ops.arrayReads).toBe(0);
  });

  it('tracks root-array compare indices accurately and isolates inner array comparisons', () => {
    const bubble = getPresetById('bubble-sort');
    const merge = getPresetById('merge-sort');
    if (bubble === undefined || merge === undefined) throw new Error('Missing preset');

    const bubbleTrace = executeSource(bubble.code, { array: [3, 1, 2], mode: 'trace' });
    const firstBubbleCompare = bubbleTrace.steps?.find((s) => s.kind === 'compare');
    expect(firstBubbleCompare?.indices).toEqual([1, 2]);

    const mergeTrace = executeSource(merge.code, { array: [3, 1, 2, 4], mode: 'trace' });
    const innerTempCompare = mergeTrace.steps?.find(
      (s) => s.kind === 'compare' && s.message.includes('->') && s.indices.length === 0,
    );
    expect(innerTempCompare).toBeDefined();
  });

  it('does not inject target global when omitted and classifies isArrayEvent', () => {
    const res = executeSource('return target', { array: [1], mode: 'trace' });
    expect(res.error?.message).toContain("Undefined variable 'target'");

    const bubble = getPresetById('bubble-sort');
    if (bubble === undefined) throw new Error('Missing bubble-sort');
    const trace = executeSource(bubble.code, { array: [3, 1], mode: 'trace' });
    const arrayEvents = (trace.steps ?? []).filter(isArrayEvent);
    expect(arrayEvents.every((s) => s.kind === 'compare' || s.kind === 'swap' || s.kind === 'write')).toBe(true);
    expect(arrayEvents.length).toBeGreaterThan(0);
  });

  it('supports built-ins floor, ceil, abs, min, max, length', () => {
    const code = `print(length(A), floor(2.9), ceil(2.1), abs(-7), min(4, 9), max(4, 9))`;
    const res = executeSource(code, { array: [1, 2, 3], mode: 'benchmark' });
    expect(res.error).toBeUndefined();
    expect(res.prints).toEqual(['3 2 3 7 4 9']);
  });
});

describe('Oren interpreter — safety limits & errors', () => {
  it('rejects 0-based and out-of-bounds array accesses with clear line numbers', () => {
    const zero = executeSource('x = A[0]', { array: [1, 2], mode: 'trace' });
    expect(zero.error?.line).toBe(1);
    expect(zero.error?.message).toContain('1-based');

    const over = executeSource('x = A[3]', { array: [1, 2], mode: 'trace' });
    expect(over.error?.line).toBe(1);
    expect(over.error?.message).toContain('out of bounds');
  });

  it('rejects division/modulo by zero and non-positive for step', () => {
    expect(executeSource('x = 5 / 0', { array: [], mode: 'trace' }).error?.message).toContain('zero');
    expect(executeSource('x = 5 div 0', { array: [], mode: 'trace' }).error?.message).toContain('zero');
    expect(executeSource('x = 5 mod 0', { array: [], mode: 'trace' }).error?.message).toContain('zero');
    expect(executeSource('for i = 1 to 5 step 0 do\nend', { array: [], mode: 'trace' }).error?.message).toContain(
      'greater than 0',
    );
  });

  it('enforces maxTraceSteps with partial steps preserved', () => {
    const res = executeSource('while true do\n  x = 1\nend', {
      array: [1, 2],
      mode: 'trace',
      limits: { maxTraceSteps: 50 },
    });
    expect(res.capped).toBe(true);
    expect(res.error?.message).toContain('Trace step limit');
    expect(res.steps?.length).toBe(50);
  });

  it('enforces maxBenchmarkOps cleanly without error', () => {
    const res = executeSource('while true do\n  x = 1\nend', {
      array: [1, 2],
      mode: 'benchmark',
      limits: { maxBenchmarkOps: 100 },
    });
    expect(res.capped).toBe(true);
    expect(res.error).toBeUndefined();
  });

  it('enforces maxRecursionDepth and maxArrayAllocation', () => {
    const rec = executeSource('function f()\n  return f()\nend\nf()', {
      array: [],
      mode: 'benchmark',
      limits: { maxRecursionDepth: 25 },
    });
    expect(rec.error?.message).toContain('Recursion depth limit');

    const alloc = executeSource('L = array(100)', {
      array: [],
      mode: 'benchmark',
      limits: { maxArrayAllocation: 50 },
    });
    expect(alloc.error?.message).toContain('allocation limit');
  });

  it('reports syntax errors through executeSource cleanly', () => {
    const res = executeSource('if true\nend', { array: [1], mode: 'trace' });
    expect(res.error?.line).toBe(1);
    expect(res.error?.column).toBe(8);
  });

  it('traces Bubble Sort on a 100-element reversed array under default SAFETY_LIMITS', () => {
    const bubble = getPresetById('bubble-sort');
    if (bubble === undefined) throw new Error('Missing bubble-sort');
    const reversed = Array.from({ length: 100 }, (_, i) => 100 - i);
    const expected = Array.from({ length: 100 }, (_, i) => i + 1);

    const res = executeSource(bubble.code, { array: reversed, mode: 'trace' });
    expect(res.error).toBeUndefined();
    expect(res.capped).toBe(false);
    expect(res.array).toEqual(expected);
    expect(res.steps?.length).toBeGreaterThan(0);
  });
});
