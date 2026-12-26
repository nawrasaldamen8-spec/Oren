import { type TraceStep } from '../../core/interpreter/types';
import {
  getPlaybackIntervalMs,
  type PlaybackSpeed,
  type StepDirection,
} from '../../hooks/usePlayback';

export type StepMotion =
  | { readonly kind: 'none' }
  | { readonly kind: 'swap'; readonly a: number; readonly b: number }
  | { readonly kind: 'shift'; readonly from: number; readonly to: number }
  | { readonly kind: 'write'; readonly index: number }
  | { readonly kind: 'done' };

export const MOTION_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const DONE_SWEEP_MAX_ELEMENTS = 64;
export const DONE_SWEEP_TOTAL_MS = 260;

const NONE_MOTION: StepMotion = { kind: 'none' };

export function computeStepMotion(
  prevStep: TraceStep | null,
  nextStep: TraceStep,
  direction: StepDirection,
): StepMotion {
  if (direction === 'jump' || prevStep === null) {
    return NONE_MOTION;
  }

  const len = nextStep.array.length;
  const inRange = (idx: number): boolean => Number.isInteger(idx) && idx >= 1 && idx <= len;

  if (direction === 'forward') {
    if (nextStep.kind === 'swap' && nextStep.indices.length === 2) {
      const [a, b] = nextStep.indices;
      if (a !== undefined && b !== undefined && a !== b && inRange(a) && inRange(b)) {
        return { kind: 'swap', a, b };
      }
      return NONE_MOTION;
    }

    if (nextStep.kind === 'write' && nextStep.indices.length >= 1) {
      const to = nextStep.indices[0];
      if (to === undefined || !inRange(to)) return NONE_MOTION;

      const nextVal = nextStep.array[to - 1];
      const prevVal = prevStep.array[to - 1];
      if (prevStep.array.length === len && nextVal !== prevVal) {
        if (to > 1 && prevStep.array[to - 2] === nextVal && nextStep.array[to - 2] === nextVal) {
          return { kind: 'shift', from: to - 1, to };
        }
        if (to < len && prevStep.array[to] === nextVal && nextStep.array[to] === nextVal) {
          return { kind: 'shift', from: to + 1, to };
        }
      }
      return { kind: 'write', index: to };
    }

    if (nextStep.kind === 'done') {
      return { kind: 'done' };
    }

    return NONE_MOTION;
  }

  // Backward stepping reverses the step we just stepped off.
  if (prevStep.kind === 'swap' && prevStep.indices.length === 2) {
    const [a, b] = prevStep.indices;
    if (a !== undefined && b !== undefined && a !== b && inRange(a) && inRange(b)) {
      return { kind: 'swap', a, b };
    }
    return NONE_MOTION;
  }

  if (prevStep.kind === 'write' && prevStep.indices.length >= 1) {
    const idx = prevStep.indices[0];
    if (idx !== undefined && inRange(idx)) {
      return { kind: 'write', index: idx };
    }
  }

  return NONE_MOTION;
}

export function computeMotionDurationMs(speed: PlaybackSpeed, isPlaying: boolean): number {
  if (speed === 'real') return 0;
  if (!isPlaying) return 260;
  const interval = getPlaybackIntervalMs(speed);
  return Math.round(Math.min(340, Math.max(36, interval * 0.72)));
}

export function computeDoneStaggerMs(count: number, indexZeroBased: number): number {
  if (count <= 1 || count > DONE_SWEEP_MAX_ELEMENTS) return 0;
  const perItem = Math.min(18, DONE_SWEEP_TOTAL_MS / count);
  return Math.round(indexZeroBased * perItem);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function canRunElementAnimation(
  el: Element | null,
  durationMs: number,
): el is HTMLElement {
  return (
    el !== null &&
    el instanceof HTMLElement &&
    durationMs > 0 &&
    !prefersReducedMotion() &&
    typeof el.animate === 'function'
  );
}
