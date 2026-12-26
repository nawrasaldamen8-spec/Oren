import { useLayoutEffect, useRef } from 'react';
import { type OrenValue, type TraceStep } from '../../core/interpreter/types';
import {
  canRunElementAnimation,
  computeDoneStaggerMs,
  MOTION_EASING,
  prefersReducedMotion,
  type StepMotion,
} from './visualizerMotion';

interface BarsViewProps {
  readonly step: TraceStep;
  readonly initialArray: readonly OrenValue[];
  readonly motion: StepMotion;
  readonly motionDurationMs: number;
  readonly cursor: number;
}

function barColorClass(step: TraceStep, oneBasedIndex: number): string {
  if (step.kind === 'done') return 'is-sorted';
  if (!step.indices.includes(oneBasedIndex)) return '';
  if (step.kind === 'compare') return 'is-compare';
  if (step.kind === 'swap') return 'is-swap';
  if (step.kind === 'write') return 'is-write';
  return '';
}

function toFiniteNumbers(values: readonly OrenValue[]): number[] {
  return values.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0));
}

export function BarsView({ step, initialArray, motion, motionDurationMs, cursor }: BarsViewProps) {
  const movableRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const activeAnimsRef = useRef<Animation[]>([]);
  const elevatedElsRef = useRef<HTMLElement[]>([]);

  const nums = toFiniteNumbers(step.array);

  useLayoutEffect(() => {
    for (const anim of activeAnimsRef.current) {
      anim.cancel();
    }
    activeAnimsRef.current = [];
    for (const el of elevatedElsRef.current) {
      el.style.zIndex = '';
    }
    elevatedElsRef.current = [];

    if (
      motionDurationMs === 0 ||
      prefersReducedMotion() ||
      motion.kind === 'none' ||
      motion.kind === 'done'
    ) {
      return;
    }

    const anims: Animation[] = [];
    const elevated: HTMLElement[] = [];

    if (motion.kind === 'swap') {
      const elA = movableRefs.current.get(motion.a) ?? null;
      const elB = movableRefs.current.get(motion.b) ?? null;
      if (canRunElementAnimation(elA, motionDurationMs) && canRunElementAnimation(elB, motionDurationMs)) {
        const rectA = elA.getBoundingClientRect();
        const rectB = elB.getBoundingClientRect();
        const dxA = rectB.left - rectA.left;
        const dxB = -dxA;

        elA.style.zIndex = '3';
        elB.style.zIndex = '2';
        elevated.push(elA, elB);

        anims.push(
          elA.animate(
            [
              { transform: `translate3d(${dxA}px, 0, 0)` },
              { transform: `translate3d(${dxA * 0.5}px, -10px, 0)`, offset: 0.5 },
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
      const elFrom = movableRefs.current.get(motion.from) ?? null;
      const elTo = movableRefs.current.get(motion.to) ?? null;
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
      const el = movableRefs.current.get(motion.index) ?? null;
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
  }, [step, motion, motionDurationMs, cursor]);

  if (nums.length === 0) {
    return <div className="empty-state">Empty array.</div>;
  }

  const initialNums = toFiniteNumbers(initialArray);
  const scaleValues = initialNums.length > 0 ? [...nums, ...initialNums] : nums;
  const minVal = Math.min(...scaleValues);
  const maxVal = Math.max(...scaleValues);
  const span = minVal < 0 ? maxVal - minVal : Math.max(1, maxVal);
  const showLabels = nums.length <= 24;
  const maxPct = showLabels ? 78 : 88;
  const basePct = 8;
  const densityCls = nums.length > 75 ? 'is-dense' : nums.length > 40 ? 'is-compact' : '';
  const sweepActive =
    step.kind === 'done' &&
    motion.kind === 'done' &&
    motionDurationMs > 0 &&
    !prefersReducedMotion();

  return (
    <div
      className={densityCls ? `bars-stage ${densityCls}` : 'bars-stage'}
      role="img"
      aria-label={`Array of ${nums.length} elements`}
    >
      {nums.map((value, idx) => {
        const oneBased = idx + 1;
        const normalized =
          minVal < 0
            ? ((value - minVal) / Math.max(1, span)) * maxPct + basePct
            : (Math.max(0, value) / Math.max(1, maxVal)) * maxPct + basePct;
        const colorCls = barColorClass(step, oneBased);
        const delayMs = sweepActive ? computeDoneStaggerMs(nums.length, idx) : 0;
        return (
          <div key={oneBased} className="bar-col" title={`A[${oneBased}] = ${value}`}>
            <div
              className="bar-movable"
              ref={(el) => {
                if (el === null) {
                  movableRefs.current.delete(oneBased);
                } else {
                  movableRefs.current.set(oneBased, el);
                }
              }}
            >
              {showLabels && <span className="bar-value tabular-nums">{value}</span>}
              <div
                className={`bar-rect ${colorCls}`}
                style={{
                  height: `${Math.min(96, normalized)}%`,
                  transitionDelay: sweepActive ? `${delayMs}ms` : undefined,
                }}
              />
            </div>
            {showLabels && <span className="bar-index tabular-nums">{oneBased}</span>}
          </div>
        );
      })}
    </div>
  );
}
