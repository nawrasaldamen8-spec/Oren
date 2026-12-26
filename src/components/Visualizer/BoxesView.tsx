import { useLayoutEffect, useRef } from 'react';
import { formatValue } from '../../core/interpreter/runtime';
import { type TraceStep } from '../../core/interpreter/types';
import { type StepDirection } from '../../hooks/usePlayback';
import {
  canRunElementAnimation,
  computeDoneStaggerMs,
  MOTION_EASING,
  prefersReducedMotion,
  type StepMotion,
} from './visualizerMotion';

interface BoxesViewProps {
  readonly step: TraceStep;
  readonly motion: StepMotion;
  readonly motionDurationMs: number;
  readonly direction: StepDirection;
  readonly cursor: number;
}

const POINTER_NAMES: ReadonlySet<string> = new Set([
  'i',
  'j',
  'k',
  'low',
  'high',
  'mid',
  'minIdx',
  'p',
  'left',
  'right',
]);

function cellColorClass(step: TraceStep, oneBasedIndex: number): string {
  if (step.kind === 'done') return 'is-sorted';
  if (!step.indices.includes(oneBasedIndex)) return '';
  if (step.kind === 'compare') return 'is-compare';
  if (step.kind === 'swap') return 'is-swap';
  if (step.kind === 'write') return 'is-write';
  return '';
}

function collectPointers(step: TraceStep): Map<number, string[]> {
  const map = new Map<number, string[]>();
  const len = step.array.length;
  const seen = new Set<string>();

  // Variables list locals first, so locals cleanly shadow globals with the same name.
  for (const v of step.variables) {
    if (!POINTER_NAMES.has(v.name) || seen.has(v.name)) continue;
    seen.add(v.name);
    if (!/^\d+$/.test(v.value)) continue;
    const idx = Number(v.value);
    if (!Number.isInteger(idx) || idx < 1 || idx > len) continue;
    const list = map.get(idx) ?? [];
    list.push(v.name);
    map.set(idx, list);
  }
  return map;
}

export function BoxesView({ step, motion, motionDurationMs, direction, cursor }: BoxesViewProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const pointerRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const prevPointerXRef = useRef<Map<string, number>>(new Map());
  const prevLenRef = useRef<number>(step.array.length);
  const activeAnimsRef = useRef<Animation[]>([]);
  const elevatedElsRef = useRef<HTMLElement[]>([]);

  useLayoutEffect(() => {
    for (const anim of activeAnimsRef.current) {
      anim.cancel();
    }
    activeAnimsRef.current = [];
    for (const el of elevatedElsRef.current) {
      el.style.zIndex = '';
    }
    elevatedElsRef.current = [];

    if (direction === 'jump' || prevLenRef.current !== step.array.length) {
      prevPointerXRef.current.clear();
      prevLenRef.current = step.array.length;
    }

    if (motionDurationMs === 0 || prefersReducedMotion() || rowRef.current === null) {
      prevPointerXRef.current.clear();
      return;
    }

    const anims: Animation[] = [];
    const elevated: HTMLElement[] = [];

    if (motion.kind === 'swap') {
      const elA = cellRefs.current.get(motion.a) ?? null;
      const elB = cellRefs.current.get(motion.b) ?? null;
      if (canRunElementAnimation(elA, motionDurationMs) && canRunElementAnimation(elB, motionDurationMs)) {
        const rectA = elA.getBoundingClientRect();
        const rectB = elB.getBoundingClientRect();
        const dxA = rectB.left - rectA.left;
        const dxB = -dxA;

        elA.style.zIndex = '2';
        elB.style.zIndex = '1';
        elevated.push(elA, elB);

        anims.push(
          elA.animate(
            [
              { transform: `translate3d(${dxA}px, 0, 0)` },
              { transform: `translate3d(${dxA * 0.5}px, -14px, 0)`, offset: 0.5 },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: motionDurationMs, easing: MOTION_EASING },
          ),
        );
        anims.push(
          elB.animate(
            [
              { transform: `translate3d(${dxB}px, 0, 0)` },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: motionDurationMs, easing: MOTION_EASING },
          ),
        );
      }
    } else if (motion.kind === 'shift') {
      const elFrom = cellRefs.current.get(motion.from) ?? null;
      const elTo = cellRefs.current.get(motion.to) ?? null;
      if (elFrom !== null && canRunElementAnimation(elTo, motionDurationMs)) {
        const rectFrom = elFrom.getBoundingClientRect();
        const rectTo = elTo.getBoundingClientRect();
        const dx = rectFrom.left - rectTo.left;

        elTo.style.zIndex = '2';
        elevated.push(elTo);

        anims.push(
          elTo.animate(
            [
              { transform: `translate3d(${dx}px, 0, 0)` },
              { transform: `translate3d(${dx * 0.5}px, -5px, 0)`, offset: 0.5 },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: motionDurationMs, easing: MOTION_EASING },
          ),
        );
      }
    } else if (motion.kind === 'write') {
      const el = cellRefs.current.get(motion.index) ?? null;
      if (canRunElementAnimation(el, motionDurationMs)) {
        el.style.zIndex = '2';
        elevated.push(el);

        anims.push(
          el.animate(
            [
              { transform: 'translate3d(0, -12px, 0)', opacity: 0.6 },
              { transform: 'translate3d(0, 0, 0)', opacity: 1 },
            ],
            { duration: Math.round(motionDurationMs * 0.85), easing: MOTION_EASING },
          ),
        );
      }
    }

    // Track pointer badge X relative to .boxes-row so horizontal scrolling never corrupts FLIP deltas.
    const rowRect = rowRef.current.getBoundingClientRect();
    const nextPointerX = new Map<string, number>();

    for (const [name, el] of pointerRefs.current.entries()) {
      const r = el.getBoundingClientRect();
      const centerX = r.left - rowRect.left + r.width / 2;
      nextPointerX.set(name, centerX);

      if (direction === 'jump') continue;
      const prevX = prevPointerXRef.current.get(name);
      if (prevX !== undefined) {
        const dx = prevX - centerX;
        if (Math.abs(dx) >= 1 && canRunElementAnimation(el, motionDurationMs)) {
          anims.push(
            el.animate(
              [
                { transform: `translate3d(${dx}px, 0, 0)` },
                { transform: 'translate3d(0, 0, 0)' },
              ],
              { duration: Math.min(240, motionDurationMs), easing: MOTION_EASING },
            ),
          );
        }
      } else if (canRunElementAnimation(el, motionDurationMs)) {
        anims.push(
          el.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 4px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: Math.min(160, motionDurationMs), easing: MOTION_EASING },
          ),
        );
      }
    }

    prevPointerXRef.current = nextPointerX;
    activeAnimsRef.current = anims;
    elevatedElsRef.current = elevated;

    return () => {
      for (const anim of activeAnimsRef.current) {
        anim.cancel();
      }
      activeAnimsRef.current = [];
      for (const el of elevatedElsRef.current) {
        el.style.zIndex = '';
      }
      elevatedElsRef.current = [];
    };
  }, [step, motion, motionDurationMs, direction, cursor]);

  if (step.array.length === 0) {
    return <div className="empty-state">Empty array.</div>;
  }

  const pointers = collectPointers(step);
  const sweepActive =
    step.kind === 'done' &&
    motion.kind === 'done' &&
    motionDurationMs > 0 &&
    !prefersReducedMotion();

  return (
    <div className="boxes-scroll scroller">
      <div className="boxes-row" ref={rowRef}>
        {step.array.map((value, idx) => {
          const oneBased = idx + 1;
          const labels = pointers.get(oneBased) ?? [];
          const colorCls = cellColorClass(step, oneBased);
          const delayMs = sweepActive ? computeDoneStaggerMs(step.array.length, idx) : 0;
          return (
            <div key={oneBased} className="box-slot">
              <div className="box-pointers">
                {labels.map((name) => (
                  <span
                    key={name}
                    className="box-pointer"
                    ref={(el) => {
                      if (el === null) {
                        pointerRefs.current.delete(name);
                      } else {
                        pointerRefs.current.set(name, el);
                      }
                    }}
                  >
                    {name}
                  </span>
                ))}
              </div>
              <div
                className={`box-cell tabular-nums ${colorCls}`}
                style={{ transitionDelay: sweepActive ? `${delayMs}ms` : undefined }}
                ref={(el) => {
                  if (el === null) {
                    cellRefs.current.delete(oneBased);
                  } else {
                    cellRefs.current.set(oneBased, el);
                  }
                }}
                title={`A[${oneBased}] = ${formatValue(value)}`}
              >
                {formatValue(value)}
              </div>
              <div className="box-index tabular-nums">{oneBased}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
