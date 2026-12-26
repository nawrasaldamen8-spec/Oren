import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import { BUILT_IN_NAMES } from '../../core/interpreter/runtime';
import { KEYWORDS } from '../../core/language/tokens';

export interface SnippetSpec {
  readonly label: string;
  readonly detail: string;
  readonly template: string;
}

export const SNIPPET_SPECS: readonly SnippetSpec[] = [
  {
    label: 'for',
    detail: '1..n',
    template: 'for ${1:i} = ${2:1} to ${3:n} do\n\t${0}\nend',
  },
  {
    label: 'ford',
    detail: 'downto',
    template: 'for ${1:i} = ${2:n} downto ${3:1} do\n\t${0}\nend',
  },
  {
    label: 'fors',
    detail: 'step',
    template: 'for ${1:i} = ${2:1} to ${3:n} step ${4:2} do\n\t${0}\nend',
  },
  {
    label: 'while',
    detail: 'while..end',
    template: 'while ${1:low <= high} do\n\t${0}\nend',
  },
  {
    label: 'if',
    detail: 'if..end',
    template: 'if ${1:condition} then\n\t${0}\nend',
  },
  {
    label: 'ife',
    detail: 'if / else',
    template: 'if ${1:condition} then\n\t${2}\nelse\n\t${0}\nend',
  },
  {
    label: 'function',
    detail: 'fn..end',
    template: 'function ${1:name}(${2:A, low, high})\n\t${0}\nend',
  },
  {
    label: 'swap',
    detail: 'swap(a, b)',
    template: 'swap(${1:A[i]}, ${2:A[j]})',
  },
  {
    label: 'print',
    detail: 'print(...)',
    template: 'print(${1:A[i]})',
  },
];

const BUILT_IN_TEMPLATE_MAP: Readonly<Record<string, { readonly detail: string; readonly template: string }>> = {
  length: { detail: 'length(A)', template: 'length(${1:A})' },
  array: { detail: 'array(size)', template: 'array(${1:size})' },
  floor: { detail: 'built-in', template: 'floor(${1:x})' },
  ceil: { detail: 'built-in', template: 'ceil(${1:x})' },
  abs: { detail: 'built-in', template: 'abs(${1:x})' },
  min: { detail: 'built-in', template: 'min(${1:a}, ${2:b})' },
  max: { detail: 'built-in', template: 'max(${1:a}, ${2:b})' },
};

const GLOBAL_NAMES: readonly string[] = ['A', 'n', 'target'];
const GLOBAL_NAME_SET: ReadonlySet<string> = new Set(GLOBAL_NAMES);
const SNIPPET_LABELS: ReadonlySet<string> = new Set(SNIPPET_SPECS.map((s) => s.label));

const SNIPPET_COMPLETIONS: readonly Completion[] = SNIPPET_SPECS.map((spec) =>
  snippetCompletion(spec.template, {
    label: spec.label,
    detail: spec.detail,
    type: 'keyword',
    boost: 2,
  }),
);

export const BUILT_IN_SNIPPETS: readonly SnippetSpec[] = [...BUILT_IN_NAMES].map((name) => {
  const entry = BUILT_IN_TEMPLATE_MAP[name];
  if (entry !== undefined) {
    return { label: name, detail: entry.detail, template: entry.template };
  }
  return { label: name, detail: 'built-in', template: `${name}(\${1})` };
});

const BUILT_IN_COMPLETIONS: readonly Completion[] = BUILT_IN_SNIPPETS.map((spec) =>
  snippetCompletion(spec.template, {
    label: spec.label,
    detail: spec.detail,
    type: 'function',
    boost: 1,
  }),
);

const GLOBAL_COMPLETIONS: readonly Completion[] = GLOBAL_NAMES.map((name) => ({
  label: name,
  detail: 'global',
  type: 'variable',
  boost: 0,
}));

const KEYWORD_COMPLETIONS: readonly Completion[] = Object.keys(KEYWORDS)
  .filter((kw) => !SNIPPET_LABELS.has(kw))
  .map((kw) => ({
    label: kw,
    detail: 'keyword',
    type: 'keyword',
    boost: -1,
  }));

const STATIC_COMPLETIONS: readonly Completion[] = [
  ...SNIPPET_COMPLETIONS,
  ...BUILT_IN_COMPLETIONS,
  ...GLOBAL_COMPLETIONS,
  ...KEYWORD_COMPLETIONS,
];

const IDENT_REGEX = /[A-Za-z_][A-Za-z0-9_]*/g;
const FUNC_DECL_PREFIX_REGEX = /\bfunction\s+$/i;

export interface DocumentSymbol {
  readonly label: string;
  readonly kind: 'var' | 'func';
}

export function extractDocumentSymbols(
  text: string,
  excludeRange: { readonly from: number; readonly to: number } | null = null,
): readonly DocumentSymbol[] {
  const symbols = new Map<string, 'var' | 'func'>();
  const lines = text.split('\n');
  let offset = 0;

  for (const rawLine of lines) {
    const commentIndex = rawLine.indexOf('//');
    const code = commentIndex === -1 ? rawLine : rawLine.slice(0, commentIndex);

    IDENT_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = IDENT_REGEX.exec(code)) !== null) {
      const name = match[0];
      const matchFrom = offset + match.index;
      const matchTo = matchFrom + name.length;

      if (
        excludeRange !== null &&
        matchFrom < excludeRange.to &&
        matchTo > excludeRange.from
      ) {
        continue;
      }

      if (
        name.toLowerCase() in KEYWORDS ||
        BUILT_IN_NAMES.has(name) ||
        GLOBAL_NAME_SET.has(name)
      ) {
        continue;
      }

      const prefix = code.slice(0, match.index);
      const isFuncDecl = FUNC_DECL_PREFIX_REGEX.test(prefix);
      const existing = symbols.get(name);
      if (isFuncDecl || existing === undefined) {
        symbols.set(name, isFuncDecl ? 'func' : 'var');
      }
    }

    offset += rawLine.length + 1;
  }

  return Array.from(symbols, ([label, kind]) => ({ label, kind }));
}

export function orenCompletionSource(context: CompletionContext): CompletionResult | null {
  const line = context.state.doc.lineAt(context.pos);
  const beforeCursor = line.text.slice(0, context.pos - line.from);

  // Stay silent inside single-line comments.
  if (beforeCursor.includes('//')) {
    return null;
  }

  const word = context.matchBefore(/[A-Za-z_][A-Za-z0-9_]*/);

  // Stay silent immediately after a numeric literal.
  if (word !== null) {
    if (word.from > line.from) {
      const prevChar = line.text[word.from - line.from - 1];
      if (prevChar !== undefined && prevChar >= '0' && prevChar <= '9') {
        return null;
      }
    }
  } else {
    if (!context.explicit) return null;
    if (/\d$/.test(beforeCursor)) return null;
  }

  const excludeRange = word !== null ? { from: word.from, to: word.to } : null;
  const dynamicCompletions: Completion[] = extractDocumentSymbols(
    context.state.doc.toString(),
    excludeRange,
  ).map((sym) => ({
    label: sym.label,
    detail: sym.kind,
    type: sym.kind === 'func' ? 'function' : 'variable',
    boost: 0,
  }));

  return {
    from: word !== null ? word.from : context.pos,
    options: [...STATIC_COMPLETIONS, ...dynamicCompletions],
    validFor: /^[A-Za-z_][A-Za-z0-9_]*$/,
  };
}
