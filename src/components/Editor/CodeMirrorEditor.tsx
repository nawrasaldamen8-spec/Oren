import {
  acceptCompletion,
  autocompletion,
  clearSnippet,
  completionKeymap,
  nextSnippetField,
  prevSnippetField,
  snippetKeymap,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import {
  highlightLinesField,
  setActiveLineEffect,
  setErrorLineEffect,
} from './activeLineExtension';
import { orenCompletionSource } from './pseudocodeCompletions';
import { orenLanguageExtensions } from './pseudocodeLanguage';
import './Editor.css';

export interface JumpRequest {
  readonly line: number;
  readonly token: number;
}

interface CodeMirrorEditorProps {
  readonly docKey: string;
  readonly value: string;
  readonly activeLine: number | null;
  readonly errorLine: number | null;
  readonly jumpRequest: JumpRequest | null;
  readonly onChange: (nextValue: string) => void;
}

const orenTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: '#1f1f1f',
      color: '#e8ebed',
      fontFamily: "var(--font-code)",
      fontSize: '13px',
    },
    '.cm-scroller': {
      overflow: 'auto',
      fontFamily: "var(--font-code)",
      lineHeight: '1.6',
    },
    '.cm-content': {
      padding: '10px 0',
      caretColor: '#d97757',
    },
    '.cm-gutters': {
      backgroundColor: '#1f1f1f',
      color: '#6b7280',
      borderRight: '1px solid #2d2d2d',
      minWidth: '40px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 10px 0 8px',
      fontVariantNumeric: 'tabular-nums',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#252526',
      color: '#e8ebed',
    },
    '.cm-cursor': {
      borderLeftColor: '#d97757',
      borderLeftWidth: '1.5px',
    },
    '.cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(217, 119, 87, 0.25) !important',
    },
    '.cm-oren-active-line': {
      backgroundColor: 'rgba(217, 119, 87, 0.14)',
    },
    '.cm-oren-error-line': {
      backgroundColor: 'rgba(209, 105, 105, 0.18)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete': {
      backgroundColor: '#252526',
      border: '1px solid #374151',
      borderRadius: '4px',
      boxShadow: 'none',
      fontFamily: 'var(--font-code)',
      fontSize: '12px',
    },
    '.cm-tooltip-autocomplete > ul': {
      maxHeight: '216px',
    },
    '.cm-tooltip-autocomplete > ul > li': {
      height: '24px',
      lineHeight: '24px',
      padding: '0 8px',
      borderLeft: '2px solid transparent',
    },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: '#3c3c3c',
      color: '#e8ebed',
      borderLeftColor: '#d97757',
    },
    '.cm-completionDetail': {
      color: '#8b949e',
      fontSize: '11px',
      fontStyle: 'normal',
    },
    '.cm-completionMatchedText': {
      color: '#d97757',
      textDecoration: 'none',
      fontWeight: '600',
    },
    '.cm-snippetField': {
      backgroundColor: 'rgba(217, 119, 87, 0.22)',
      borderRadius: '2px',
      outline: '1px solid rgba(217, 119, 87, 0.5)',
    },
    '&.cm-focused': {
      outline: 'none',
    },
  },
  { dark: true },
);

export function CodeMirrorEditor({
  docKey,
  value,
  activeLine,
  errorLine,
  jumpRequest,
  onChange,
}: CodeMirrorEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const suppressChangeRef = useRef(false);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (hostRef.current === null) return;
    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        history(),
        indentUnit.of('  '),
        snippetKeymap.of([]),
        autocompletion({
          override: [orenCompletionSource],
          activateOnTyping: true,
          selectOnOpen: true,
          icons: false,
          defaultKeymap: false,
        }),
        Prec.highest(
          keymap.of([
            { key: 'Tab', run: acceptCompletion },
            { key: 'Tab', run: nextSnippetField },
            { key: 'Shift-Tab', run: prevSnippetField },
            ...completionKeymap,
            { key: 'Escape', run: clearSnippet },
          ]),
        ),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        orenLanguageExtensions,
        highlightLinesField,
        orenTheme,
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !suppressChangeRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate editor state only when switching active tab identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docKey]);

  useEffect(() => {
    const view = viewRef.current;
    if (view === null) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc === value) return;
    suppressChangeRef.current = true;
    view.dispatch({
      changes: { from: 0, to: currentDoc.length, insert: value },
    });
    suppressChangeRef.current = false;
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (view === null) return;
    view.dispatch({
      effects: [setActiveLineEffect.of(activeLine), setErrorLineEffect.of(errorLine)],
    });
    if (activeLine !== null && activeLine >= 1 && activeLine <= view.state.doc.lines) {
      const line = view.state.doc.line(activeLine);
      view.dispatch({ effects: EditorView.scrollIntoView(line.from, { y: 'nearest' }) });
    }
  }, [activeLine, errorLine, docKey]);

  useEffect(() => {
    if (jumpRequest === null) return;
    const view = viewRef.current;
    if (view === null) return;
    const targetLine = Math.max(1, Math.min(view.state.doc.lines, jumpRequest.line));
    const line = view.state.doc.line(targetLine);
    view.dispatch({
      selection: { anchor: line.from },
      effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
    });
    view.focus();
  }, [jumpRequest]);

  return <div ref={hostRef} className="editor-host" />;
}
