import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { KEYWORDS } from '../../core/language/tokens';
import { BUILT_IN_NAMES } from '../../core/interpreter/runtime';

const orenStreamLanguage = StreamLanguage.define({
  name: 'oren-pseudocode',
  token(stream) {
    if (stream.eatSpace()) return null;

    if (stream.match('//')) {
      stream.skipToEnd();
      return 'comment';
    }

    if (stream.match(/^\d+(\.\d+)?/)) {
      return 'number';
    }

    if (stream.match(/^(:=|==|!=|<=|>=|←|[=<>+\-*/%])/)) {
      return 'operator';
    }

    if (stream.match(/^[()[\],;]/)) {
      return 'punctuation';
    }

    if (stream.match(/^[A-Za-z_][A-Za-z0-9_]*/)) {
      const word = stream.current();
      const lower = word.toLowerCase();
      if (lower === 'true' || lower === 'false') return 'bool';
      if (lower === 'swap' || lower === 'print' || BUILT_IN_NAMES.has(word)) return 'variableName.function';
      if (Object.prototype.hasOwnProperty.call(KEYWORDS, lower)) return 'keyword';
      return 'variableName';
    }

    stream.next();
    return null;
  },
});

const orenHighlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: '#d97757', fontWeight: '600' },
  { tag: t.function(t.variableName), color: '#f0a890' },
  { tag: t.bool, color: '#f0a890' },
  { tag: t.number, color: '#f3c6b6' },
  { tag: t.comment, color: '#8b949e', fontStyle: 'italic' },
  { tag: t.operator, color: '#cccccc' },
  { tag: t.punctuation, color: '#9ca3af' },
  { tag: t.variableName, color: '#e8ebed' },
]);

export const orenLanguageExtensions = [
  orenStreamLanguage,
  syntaxHighlighting(orenHighlightStyle),
];
