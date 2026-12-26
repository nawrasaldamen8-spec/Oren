import { useEffect, useRef } from 'react';
import { CloseIcon } from './Icons';
import './SyntaxGuideModal.css';

interface SyntaxGuideModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

const REFERENCE_ROWS: readonly (readonly [string, string])[] = [
  ['Indexing (1-based)', 'A[1] .. A[n]  (A[0] is invalid)'],
  ['Globals', 'A (array), n (length), target (search)'],
  ['Assignment', 'x = 1   |   x := 1   |   x ← 1'],
  ['Comment', '// single-line comment'],
  ['If / Else', 'if cond then ... else if cond then ... else ... end'],
  ['For (ascending)', 'for i = 1 to n [step 2] do ... end'],
  ['For (descending)', 'for i = n downto 1 [step 2] do ... end'],
  ['While', 'while low <= high do ... end'],
  ['Loop control', 'break   |   continue'],
  ['Function', 'function name(a, b) ... return x end'],
  ['Swap', 'swap(A[i], A[j])'],
  ['Print', 'print(x, A[i])'],
  ['Arithmetic', '+  -  *  /  div (floor)  mod / %'],
  ['Comparison', '==  !=  <  <=  >  >='],
  ['Logic (short-circuit)', 'and   |   or   |   not'],
  ['Built-ins', 'length(arr), array(size), floor, ceil, abs, min, max'],
  ['Literals', '42, 3.14, true, false, [1, 2, 3]'],
  ['Keywords', 'Case-insensitive (IF / if); variables are case-sensitive'],
  ['Autocomplete', 'Ctrl+Space  |  Tab / Enter accept  |  Tab jump fields'],
];

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  try {
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  } finally {
    probe.remove();
  }
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

async function closeTopLayer(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      let timeoutId: number | undefined;
      try {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise<void>((resolve) => {
            timeoutId = window.setTimeout(resolve, 400);
          }),
        ]);
      } finally {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      }
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) dialog.close();
}

export function SyntaxGuideModal({ open, onClose }: SyntaxGuideModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;

    if (open) {
      dialog.removeAttribute('data-closing');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      void closeTopLayer(dialog);
    }
  }, [open]);

  // Route native cancel (Esc / closedby light dismiss) through top-layer exit helper
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    const onCancel = (event: Event) => {
      event.preventDefault();
      void closeTopLayer(dialog);
    };
    dialog.addEventListener('cancel', onCancel);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
    };
  }, []);

  // Safari fallback for declarative closedby="any" per Modern Web Guidance
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (event: PointerEvent): boolean => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };
    const onDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };
    const onUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) void closeTopLayer(dialog);
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="syntax-dialog"
      aria-labelledby="syntax-ref-title"
      onClose={() => {
        if (dialogRef.current !== null) {
          dialogRef.current.removeAttribute('data-closing');
          dialogRef.current.returnValue = '';
        }
        onClose();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="syntax-dialog-header">
        <h1 id="syntax-ref-title">Syntax Reference</h1>
        <button
          type="button"
          className="btn-icon"
          aria-label="Close"
          title="Close"
          onClick={() => {
            if (dialogRef.current !== null) void closeTopLayer(dialogRef.current);
          }}
        >
          <CloseIcon size={14} />
        </button>
      </div>
      <div className="syntax-dialog-body scroller">
        <table className="syntax-table">
          <thead>
            <tr>
              <th>Construct</th>
              <th>Example</th>
            </tr>
          </thead>
          <tbody>
            {REFERENCE_ROWS.map(([construct, example]) => (
              <tr key={construct}>
                <td className="syntax-construct">{construct}</td>
                <td className="syntax-example">{example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </dialog>
  );
}
