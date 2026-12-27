export type LandingStep = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type LandingFileId = 'insertion' | 'merge' | 'bubble';
export type LandingToolTab = 'visualizer' | 'analyzer' | 'charts' | 'compare';
export type LandingFocusArea = 'none' | 'explorer' | 'editor' | 'bottom' | 'right';

export interface CodeToken {
  readonly text: string;
  readonly cls?: 'kw' | 'fn' | 'num' | 'cmt';
}

export interface CodeLine {
  readonly num: number;
  readonly tokens: readonly CodeToken[];
}

export interface LandingFileSpec {
  readonly id: LandingFileId;
  readonly name: string;
  readonly lines: readonly CodeLine[];
}

export interface ExplainCopy {
  readonly title: string;
  readonly body: string;
}

export interface SceneConfig {
  readonly step: LandingStep;
  readonly fileId: LandingFileId;
  readonly toolTab: LandingToolTab;
  readonly focusArea: LandingFocusArea;
  readonly activeLineNum: number | null;
  readonly liveTypeLine: boolean;
  readonly showAutocomplete: boolean;
  readonly showBottomStrip: boolean;
  readonly explain?: ExplainCopy;
}

export function countTokenChars(tokens: readonly CodeToken[]): number {
  let total = 0;
  for (const tok of tokens) {
    total += tok.text.length;
  }
  return total;
}

export function countLeadingSpaces(tokens: readonly CodeToken[]): number {
  let spaces = 0;
  for (const tok of tokens) {
    for (let i = 0; i < tok.text.length; i += 1) {
      if (tok.text[i] === ' ') {
        spaces += 1;
      } else {
        return spaces;
      }
    }
  }
  return spaces;
}

export function sliceTokens(
  tokens: readonly CodeToken[],
  maxChars: number,
): readonly CodeToken[] {
  if (maxChars <= 0) return [];
  const out: CodeToken[] = [];
  let remaining = maxChars;

  for (const tok of tokens) {
    if (remaining <= 0) break;
    if (tok.text.length <= remaining) {
      out.push(tok);
      remaining -= tok.text.length;
    } else {
      out.push(
        tok.cls !== undefined
          ? { text: tok.text.slice(0, remaining), cls: tok.cls }
          : { text: tok.text.slice(0, remaining) },
      );
      remaining = 0;
    }
  }
  return out;
}

// Derived verbatim from canonical Oren Pseudocode v1 presets (src/core/presets/presets.ts).
export const INSERTION_SORT_LINES: readonly CodeLine[] = [
  {
    num: 1,
    tokens: [
      { text: 'for', cls: 'kw' },
      { text: ' i = ' },
      { text: '2', cls: 'num' },
      { text: ' ' },
      { text: 'to', cls: 'kw' },
      { text: ' n ' },
      { text: 'do', cls: 'kw' },
    ],
  },
  { num: 2, tokens: [{ text: '  key = A[i]' }] },
  {
    num: 3,
    tokens: [
      { text: '  j = i - ' },
      { text: '1', cls: 'num' },
    ],
  },
  {
    num: 4,
    tokens: [
      { text: '  ' },
      { text: 'while', cls: 'kw' },
      { text: ' j >= ' },
      { text: '1', cls: 'num' },
      { text: ' ' },
      { text: 'and', cls: 'kw' },
      { text: ' A[j] > key ' },
      { text: 'do', cls: 'kw' },
    ],
  },
  {
    num: 5,
    tokens: [
      { text: '    A[j + ' },
      { text: '1', cls: 'num' },
      { text: '] = A[j]' },
    ],
  },
  {
    num: 6,
    tokens: [
      { text: '    j = j - ' },
      { text: '1', cls: 'num' },
    ],
  },
  { num: 7, tokens: [{ text: '  ' }, { text: 'end', cls: 'kw' }] },
  {
    num: 8,
    tokens: [
      { text: '  A[j + ' },
      { text: '1', cls: 'num' },
      { text: '] = key' },
    ],
  },
  { num: 9, tokens: [{ text: 'end', cls: 'kw' }] },
];

export const MERGE_SORT_LINES: readonly CodeLine[] = [
  {
    num: 1,
    tokens: [
      { text: 'function', cls: 'kw' },
      { text: ' ' },
      { text: 'mergeSort', cls: 'fn' },
      { text: '(A, left, right)' },
    ],
  },
  {
    num: 2,
    tokens: [
      { text: '  ' },
      { text: 'if', cls: 'kw' },
      { text: ' left < right ' },
      { text: 'then', cls: 'kw' },
    ],
  },
  {
    num: 3,
    tokens: [
      { text: '    mid = (left + right) ' },
      { text: 'div', cls: 'kw' },
      { text: ' ' },
      { text: '2', cls: 'num' },
    ],
  },
  {
    num: 4,
    tokens: [
      { text: '    ' },
      { text: 'mergeSort', cls: 'fn' },
      { text: '(A, left, mid)' },
    ],
  },
  {
    num: 5,
    tokens: [
      { text: '    ' },
      { text: 'mergeSort', cls: 'fn' },
      { text: '(A, mid + ' },
      { text: '1', cls: 'num' },
      { text: ', right)' },
    ],
  },
  {
    num: 6,
    tokens: [
      { text: '    ' },
      { text: 'merge', cls: 'fn' },
      { text: '(A, left, mid, right)' },
    ],
  },
  { num: 7, tokens: [{ text: '  ' }, { text: 'end', cls: 'kw' }] },
  { num: 8, tokens: [{ text: 'end', cls: 'kw' }] },
  {
    num: 9,
    tokens: [
      { text: 'mergeSort', cls: 'fn' },
      { text: '(A, ' },
      { text: '1', cls: 'num' },
      { text: ', n)' },
    ],
  },
];

export const BUBBLE_SORT_LINES: readonly CodeLine[] = [
  {
    num: 1,
    tokens: [
      { text: 'for', cls: 'kw' },
      { text: ' i = ' },
      { text: '1', cls: 'num' },
      { text: ' ' },
      { text: 'to', cls: 'kw' },
      { text: ' n - ' },
      { text: '1', cls: 'num' },
      { text: ' ' },
      { text: 'do', cls: 'kw' },
    ],
  },
  {
    num: 2,
    tokens: [
      { text: '  swapped = ' },
      { text: 'false', cls: 'kw' },
    ],
  },
  {
    num: 3,
    tokens: [
      { text: '  ' },
      { text: 'for', cls: 'kw' },
      { text: ' j = ' },
      { text: '1', cls: 'num' },
      { text: ' ' },
      { text: 'to', cls: 'kw' },
      { text: ' n - i ' },
      { text: 'do', cls: 'kw' },
    ],
  },
  {
    num: 4,
    tokens: [
      { text: '    ' },
      { text: 'if', cls: 'kw' },
      { text: ' A[j] > A[j + ' },
      { text: '1', cls: 'num' },
      { text: '] ' },
      { text: 'then', cls: 'kw' },
    ],
  },
  {
    num: 5,
    tokens: [
      { text: '      ' },
      { text: 'swap', cls: 'fn' },
      { text: '(A[j], A[j + ' },
      { text: '1', cls: 'num' },
      { text: '])' },
    ],
  },
  {
    num: 6,
    tokens: [
      { text: '      swapped = ' },
      { text: 'true', cls: 'kw' },
    ],
  },
  { num: 7, tokens: [{ text: '    ' }, { text: 'end', cls: 'kw' }] },
  { num: 8, tokens: [{ text: '  ' }, { text: 'end', cls: 'kw' }] },
  {
    num: 9,
    tokens: [
      { text: '  ' },
      { text: 'if', cls: 'kw' },
      { text: ' ' },
      { text: 'not', cls: 'kw' },
      { text: ' swapped ' },
      { text: 'then', cls: 'kw' },
    ],
  },
  { num: 10, tokens: [{ text: '    ' }, { text: 'break', cls: 'kw' }] },
  { num: 11, tokens: [{ text: '  ' }, { text: 'end', cls: 'kw' }] },
  { num: 12, tokens: [{ text: 'end', cls: 'kw' }] },
];

export const FILES_BY_ID: Readonly<Record<LandingFileId, LandingFileSpec>> = {
  insertion: {
    id: 'insertion',
    name: 'insertion-sort.oren',
    lines: INSERTION_SORT_LINES,
  },
  merge: {
    id: 'merge',
    name: 'merge-sort.oren',
    lines: MERGE_SORT_LINES,
  },
  bubble: {
    id: 'bubble',
    name: 'bubble-sort.oren',
    lines: BUBBLE_SORT_LINES,
  },
};

export const FILE_TAB_ORDER: readonly LandingFileId[] = ['insertion', 'merge', 'bubble'];

export const EXPLORER_WORKSPACE: readonly string[] = ['custom-sort.oren'];

export const EXPLORER_PRESETS: readonly {
  readonly name: string;
  readonly targetStep: LandingStep;
  readonly fileId?: LandingFileId;
}[] = [
  { name: 'bubble-sort.oren', targetStep: 7, fileId: 'bubble' },
  { name: 'insertion-sort.oren', targetStep: 1, fileId: 'insertion' },
  { name: 'selection-sort.oren', targetStep: 1 },
  { name: 'merge-sort.oren', targetStep: 6, fileId: 'merge' },
  { name: 'quick-sort.oren', targetStep: 1 },
  { name: 'linear-search.oren', targetStep: 1 },
  { name: 'binary-search.oren', targetStep: 1 },
];

export const SCENES: Readonly<Record<LandingStep, SceneConfig>> = {
  0: {
    step: 0,
    fileId: 'insertion',
    toolTab: 'visualizer',
    focusArea: 'none',
    activeLineNum: 4,
    liveTypeLine: false,
    showAutocomplete: false,
    showBottomStrip: false,
  },
  1: {
    step: 1,
    fileId: 'insertion',
    toolTab: 'visualizer',
    focusArea: 'explorer',
    activeLineNum: 1,
    liveTypeLine: true,
    showAutocomplete: false,
    showBottomStrip: false,
    explain: {
      title: 'Start from 7 course presets',
      body: 'Open classic sorting and searching algorithms or create your own workspace files.',
    },
  },
  2: {
    step: 2,
    fileId: 'insertion',
    toolTab: 'visualizer',
    focusArea: 'editor',
    activeLineNum: 4,
    liveTypeLine: true,
    showAutocomplete: true,
    showBottomStrip: false,
    explain: {
      title: 'Exact syntax. Tab snippets.',
      body: 'Expand loops with Tab, jump through placeholders, and catch errors on the exact line.',
    },
  },
  3: {
    step: 3,
    fileId: 'insertion',
    toolTab: 'visualizer',
    focusArea: 'bottom',
    activeLineNum: 2,
    liveTypeLine: true,
    showAutocomplete: false,
    showBottomStrip: true,
    explain: {
      title: 'Generate inputs. Inspect variables.',
      body: 'Build random, sorted, or reversed arrays and track every variable and stack frame.',
    },
  },
  4: {
    step: 4,
    fileId: 'insertion',
    toolTab: 'visualizer',
    focusArea: 'right',
    activeLineNum: 5,
    liveTypeLine: true,
    showAutocomplete: false,
    showBottomStrip: false,
    explain: {
      title: 'Watch every swap and pointer',
      body: 'Step forward or back in Bars and Boxes with physical swaps, shifts, and Real speed.',
    },
  },
  5: {
    step: 5,
    fileId: 'insertion',
    toolTab: 'analyzer',
    focusArea: 'right',
    activeLineNum: 1,
    liveTypeLine: true,
    showAutocomplete: false,
    showBottomStrip: false,
    explain: {
      title: 'Measure Best, Avg, and Worst',
      body: 'Benchmark 7 input sizes in a Web Worker and fit empirical Big-O.',
    },
  },
  6: {
    step: 6,
    fileId: 'merge',
    toolTab: 'charts',
    focusArea: 'right',
    activeLineNum: 4,
    liveTypeLine: true,
    showAutocomplete: false,
    showBottomStrip: false,
    explain: {
      title: 'Plot growth against Big-O',
      body: 'Overlay measured ops or milliseconds on reference curves in Linear or Log scale.',
    },
  },
  7: {
    step: 7,
    fileId: 'bubble',
    toolTab: 'compare',
    focusArea: 'right',
    activeLineNum: 5,
    liveTypeLine: true,
    showAutocomplete: false,
    showBottomStrip: false,
    explain: {
      title: 'Compare two algorithms',
      body: 'Run two files on identical inputs and inspect the exact A/B ratio.',
    },
  },
  8: {
    step: 8,
    fileId: 'bubble',
    toolTab: 'compare',
    focusArea: 'none',
    activeLineNum: null,
    liveTypeLine: false,
    showAutocomplete: false,
    showBottomStrip: false,
  },
};

export const TOOL_TAB_TO_STEP: Readonly<Record<LandingToolTab, LandingStep>> = {
  visualizer: 4,
  analyzer: 5,
  charts: 6,
  compare: 7,
};

export interface AutocompleteItem {
  readonly label: string;
  readonly detail: string;
  readonly selected?: boolean;
}

export const AUTOCOMPLETE_ITEMS: readonly AutocompleteItem[] = [
  { label: 'for', detail: '1..n', selected: true },
  { label: 'swap', detail: 'swap(a, b)' },
  { label: 'print', detail: 'print(...)' },
];

export interface BottomStripVar {
  readonly name: string;
  readonly value: string;
  readonly scope: 'global' | 'local';
}

export const BOTTOM_STRIP_VARS: readonly BottomStripVar[] = [
  { name: 'i', value: '4', scope: 'global' },
  { name: 'j', value: '3', scope: 'global' },
  { name: 'key', value: '4', scope: 'global' },
  { name: 'n', value: '8', scope: 'global' },
];

export const BOTTOM_STRIP_DISTRIBUTIONS: readonly string[] = [
  'Random',
  'Sorted',
  'Reversed',
  'Nearly Sorted',
];

export interface VizCell {
  readonly index: number;
  readonly value: number;
  readonly pct: number;
  readonly highlighted?: boolean;
  readonly pointers?: readonly string[];
}

export const VIZ_CELLS: readonly VizCell[] = [
  { index: 1, value: 2, pct: 24 },
  { index: 2, value: 5, pct: 56 },
  { index: 3, value: 9, pct: 92, highlighted: true, pointers: ['j'] },
  { index: 4, value: 4, pct: 46, highlighted: true, pointers: ['i'] },
  { index: 5, value: 7, pct: 74 },
  { index: 6, value: 1, pct: 16 },
  { index: 7, value: 6, pct: 64 },
  { index: 8, value: 3, pct: 36 },
];

export interface AnalyzerMockSummary {
  readonly label: string;
  readonly dist: string;
  readonly bigO: string;
}

export const ANALYZER_MOCK_SUMMARY: readonly AnalyzerMockSummary[] = [
  { label: 'Best', dist: 'Sorted', bigO: 'O(n)' },
  { label: 'Avg', dist: 'Random', bigO: 'O(n^2)' },
  { label: 'Worst', dist: 'Reversed', bigO: 'O(n^2)' },
];

export interface AnalyzerMockRow {
  readonly n: number;
  readonly best: string;
  readonly avg: string;
  readonly worst: string;
  readonly ms: string;
}

export const ANALYZER_MOCK_ROWS: readonly AnalyzerMockRow[] = [
  { n: 10, best: '45', avg: '176', worst: '295', ms: '0.03' },
  { n: 50, best: '245', avg: '3,810', worst: '7,420', ms: '0.32' },
  { n: 200, best: '995', avg: '60,412', worst: '119,600', ms: '4.81' },
  { n: 500, best: '2,495', avg: '376,204', worst: '748,500', ms: '29.40' },
];

// Measured directly from Oren's Compare tab (Standard depth, Average case).
export interface CompareMockRow {
  readonly n: number;
  readonly a: string;
  readonly b: string;
  readonly ratio: string;
}

export const COMPARE_MOCK_ROWS: readonly CompareMockRow[] = [
  { n: 10, a: '308', b: '692', ratio: '0.45x' },
  { n: 100, a: '31,758', b: '12,481', ratio: '2.54x' },
  { n: 500, a: '807,121', b: '81,096', ratio: '9.95x' },
];

export const GITHUB_REPO_URL = 'https://github.com/nawrasaldamen8-spec/Oren';

export const TEAM_MEMBERS: readonly string[] = [
  'Nawras Mohammad',
  'Issa Atiyeh',
  'Zaid Al-Haj Ahmad',
  'Omar Al-Atoum',
  'Rashad Ahmad',
  'Mohammad Atoum',
  'Obada Al-Raoush',
  'Saleh Muammar',
];
