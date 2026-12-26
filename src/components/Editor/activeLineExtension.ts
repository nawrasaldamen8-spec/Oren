import { RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';

export const setActiveLineEffect = StateEffect.define<number | null>();
export const setErrorLineEffect = StateEffect.define<number | null>();

interface HighlightLinesState {
  readonly activeLine: number | null;
  readonly errorLine: number | null;
}

const activeLineDeco = Decoration.line({ class: 'cm-oren-active-line' });
const errorLineDeco = Decoration.line({ class: 'cm-oren-error-line' });

function buildDecorations(lines: HighlightLinesState, doc: EditorView['state']['doc']): DecorationSet {
  const entries: { pos: number; deco: Decoration }[] = [];
  if (lines.activeLine !== null && lines.activeLine >= 1 && lines.activeLine <= doc.lines) {
    entries.push({ pos: doc.line(lines.activeLine).from, deco: activeLineDeco });
  }
  if (lines.errorLine !== null && lines.errorLine >= 1 && lines.errorLine <= doc.lines) {
    entries.push({ pos: doc.line(lines.errorLine).from, deco: errorLineDeco });
  }
  entries.sort((a, b) => a.pos - b.pos);

  const builder = new RangeSetBuilder<Decoration>();
  for (const entry of entries) {
    builder.add(entry.pos, entry.pos, entry.deco);
  }
  return builder.finish();
}

export const highlightLinesField = StateField.define<HighlightLinesState>({
  create() {
    return { activeLine: null, errorLine: null };
  },
  update(value, tr) {
    let next = value;
    for (const effect of tr.effects) {
      if (effect.is(setActiveLineEffect)) {
        next = { ...next, activeLine: effect.value };
      } else if (effect.is(setErrorLineEffect)) {
        next = { ...next, errorLine: effect.value };
      }
    }
    return next;
  },
  provide(field) {
    return EditorView.decorations.compute([field], (state) =>
      buildDecorations(state.field(field), state.doc),
    );
  },
});
