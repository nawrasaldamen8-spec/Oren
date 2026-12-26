import { ensureSyntaxTree } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUILT_IN_NAMES } from '../../../core/interpreter/runtime';
import { orenLanguageExtensions } from '../pseudocodeLanguage';

describe('orenLanguageExtensions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tokenizes built-ins, swap, print, keywords, literals, comments, and operators without console warnings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const builtInCalls = Array.from(BUILT_IN_NAMES)
      .map((name) => `  x = ${name}(A)`)
      .join('\n');

    const doc = [
      '// Sample Oren pseudocode covering all token categories',
      'function demo(A, n)',
      '  flag = true',
      '  done = false',
      '  count = 42.5',
      builtInCalls,
      '  for i = 1 to n - 1 do',
      '    if A[i] >= A[i + 1] and A[i] != 0 then',
      '      swap(A[i], A[i + 1])',
      '      print(A[i])',
      '    end',
      '  end',
      '  return count',
      'end',
    ].join('\n');

    const state = EditorState.create({
      doc,
      extensions: orenLanguageExtensions,
    });
    const tree = ensureSyntaxTree(state, state.doc.length, 5000);

    expect(tree).not.toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(0);
  });
});
