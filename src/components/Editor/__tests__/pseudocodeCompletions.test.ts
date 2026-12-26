import { CompletionContext } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { parse } from '../../../core/language/parser';
import {
  BUILT_IN_SNIPPETS,
  orenCompletionSource,
  SNIPPET_SPECS,
} from '../pseudocodeCompletions';

function expandSnippetDefaults(template: string): string {
  return template
    .replace(/\t/g, '  ')
    .replace(/\$\{\d+:([^}]*)\}/g, '$1')
    .replace(/\$\{\d+\}/g, '');
}

function queryAt(doc: string, pos: number, explicit = false) {
  const state = EditorState.create({ doc });
  const context = new CompletionContext(state, pos, explicit);
  return orenCompletionSource(context);
}

describe('orenCompletionSource', () => {
  it('suggests for, ford, and fors when typing "for"', () => {
    const result = queryAt('for', 3);
    expect(result).not.toBeNull();
    const labels = result?.options.map((opt) => opt.label) ?? [];
    expect(labels).toContain('for');
    expect(labels).toContain('ford');
    expect(labels).toContain('fors');
  });

  it('stays silent inside // comments even when triggered explicitly', () => {
    expect(queryAt('// for', 6, false)).toBeNull();
    expect(queryAt('// for', 6, true)).toBeNull();
    expect(queryAt('x = 1 // fo', 11, false)).toBeNull();
  });

  it('stays silent immediately after a numeric literal', () => {
    expect(queryAt('x = 42', 6, false)).toBeNull();
    expect(queryAt('x = 42', 6, true)).toBeNull();
    expect(queryAt('42f', 3, false)).toBeNull();
  });

  it('returns null when there is no word prefix unless explicit', () => {
    expect(queryAt('', 0, false)).toBeNull();
    const explicit = queryAt('', 0, true);
    expect(explicit).not.toBeNull();
    expect(explicit?.from).toBe(0);
    expect(explicit?.options.length).toBeGreaterThan(0);
  });

  it('includes dynamic vars and funcs without duplicating keywords, built-ins, globals, or current partial word', () => {
    const doc = [
      '// commentedOut = 1',
      'function partition(A, low, high)',
      '  minIdx = low',
      '  return minIdx',
      'end',
      'mi',
    ].join('\n');
    const result = queryAt(doc, doc.length, false);
    expect(result).not.toBeNull();

    const options = result?.options ?? [];
    const byLabel = new Map<string, string[]>();
    for (const opt of options) {
      const list = byLabel.get(opt.label) ?? [];
      list.push(opt.detail ?? '');
      byLabel.set(opt.label, list);
    }

    expect(byLabel.get('partition')).toEqual(['func']);
    expect(byLabel.get('minIdx')).toEqual(['var']);
    expect(byLabel.has('commentedOut')).toBe(false);
    expect(byLabel.has('mi')).toBe(false);
    expect(byLabel.get('min')).toEqual(['built-in']);
    expect(byLabel.get('A')).toEqual(['global']);
    expect(byLabel.get('n')).toEqual(['global']);
    expect(byLabel.get('target')).toEqual(['global']);
    expect(byLabel.get('return')).toEqual(['keyword']);
  });

  it('expands every block/statement snippet to valid Oren Pseudocode v1', () => {
    for (const spec of SNIPPET_SPECS) {
      const expanded = expandSnippetDefaults(spec.template);
      const program = parse(expanded);
      expect(program.body.length, `snippet "${spec.label}" should parse`).toBeGreaterThan(0);
    }
  });

  it('expands every built-in snippet to a valid expression statement', () => {
    for (const spec of BUILT_IN_SNIPPETS) {
      const expanded = `x = ${expandSnippetDefaults(spec.template)}`;
      const program = parse(expanded);
      expect(program.body.length, `built-in "${spec.label}" should parse`).toBeGreaterThan(0);
    }
  });
});
