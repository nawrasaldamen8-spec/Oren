import { useEffect, useMemo, useRef, useState } from 'react';
import { isArrayEvent, type OrenValue, type TraceStep } from '../core/interpreter/types';

export type StepFilterMode = 'all' | 'array';
export type PlaybackSpeed = 0.25 | 0.5 | 1 | 2 | 4 | 8 | 'real';
export type StepDirection = 'forward' | 'backward' | 'jump';

export interface StepTransition {
  readonly prevStep: TraceStep | null;
  readonly direction: StepDirection;
}

interface PlaybackCursorState {
  readonly cursor: number;
  readonly prevStep: TraceStep | null;
  readonly direction: StepDirection;
}

const BASE_INTERVAL_MS = 450;

export function getPlaybackIntervalMs(speed: PlaybackSpeed): number {
  if (speed === 'real') return 0;
  return Math.max(40, Math.round(BASE_INTERVAL_MS / speed));
}

export function usePlayback(steps: readonly TraceStep[], realDurationMs: number | null = null) {
  const [filterMode, setFilterMode] = useState<StepFilterMode>('all');
  const [cursorState, setCursorState] = useState<PlaybackCursorState>({
    cursor: 0,
    prevStep: null,
    direction: 'jump',
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const cursorRef = useRef(0);

  const visibleSteps = useMemo(() => {
    if (filterMode === 'all') return steps;
    return steps.filter((step) => isArrayEvent(step) || step.kind === 'done');
  }, [steps, filterMode]);

  const initialArray = useMemo<readonly OrenValue[]>(() => steps[0]?.array ?? [], [steps]);

  const moveTo = (nextIndex: number) => {
    const maxIdx = Math.max(0, visibleSteps.length - 1);
    const next = Math.max(0, Math.min(maxIdx, nextIndex));
    setCursorState((prev) => {
      if (next === prev.cursor) return prev;
      const direction: StepDirection =
        next === prev.cursor + 1
          ? 'forward'
          : next === prev.cursor - 1
            ? 'backward'
            : 'jump';
      return {
        cursor: next,
        prevStep: direction === 'jump' ? null : (visibleSteps[prev.cursor] ?? null),
        direction,
      };
    });
  };

  useEffect(() => {
    setCursorState({ cursor: 0, prevStep: null, direction: 'jump' });
    setIsPlaying(false);
  }, [steps]);

  useEffect(() => {
    const maxIdx = Math.max(0, visibleSteps.length - 1);
    setCursorState((prev) => {
      const clamped = Math.max(0, Math.min(prev.cursor, maxIdx));
      if (clamped === prev.cursor && prev.prevStep === null && prev.direction === 'jump') {
        return prev;
      }
      return { cursor: clamped, prevStep: null, direction: 'jump' };
    });
  }, [filterMode, visibleSteps.length]);

  useEffect(() => {
    cursorRef.current = cursorState.cursor;
  }, [cursorState.cursor]);

  useEffect(() => {
    if (!isPlaying || speed === 'real' || visibleSteps.length === 0) return;
    if (cursorState.cursor >= visibleSteps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const interval = getPlaybackIntervalMs(speed);
    const timer = window.setTimeout(() => {
      const maxIdx = visibleSteps.length - 1;
      const next = Math.min(cursorState.cursor + 1, maxIdx);
      setCursorState((prev) => {
        if (next === prev.cursor) return prev;
        return {
          cursor: next,
          prevStep: visibleSteps[prev.cursor] ?? null,
          direction: next === prev.cursor + 1 ? 'forward' : 'jump',
        };
      });
      if (next >= maxIdx) setIsPlaying(false);
    }, interval);
    return () => window.clearTimeout(timer);
  }, [isPlaying, cursorState.cursor, speed, visibleSteps]);

  useEffect(() => {
    if (!isPlaying || speed !== 'real' || visibleSteps.length === 0) return;
    const lastIndex = visibleSteps.length - 1;
    const startCursor = cursorRef.current;
    if (lastIndex <= 0 || startCursor >= lastIndex) {
      setIsPlaying(false);
      return;
    }
    const remainingMs =
      Math.max(0.01, realDurationMs ?? 0) * ((lastIndex - startCursor) / Math.max(1, lastIndex));
    const startTime = performance.now();
    let cancelled = false;
    let rafId = 0;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = Math.max(0, now - startTime);
      const progress = Math.min(1, elapsed / remainingMs);
      const nextCursor = Math.min(
        lastIndex,
        Math.round(startCursor + progress * (lastIndex - startCursor)),
      );
      setCursorState({ cursor: nextCursor, prevStep: null, direction: 'jump' });
      if (nextCursor >= lastIndex) {
        setIsPlaying(false);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, speed, visibleSteps.length, realDurationMs]);

  const stepTransition = useMemo<StepTransition>(
    () => ({ prevStep: cursorState.prevStep, direction: cursorState.direction }),
    [cursorState.prevStep, cursorState.direction],
  );

  const cursor = cursorState.cursor;
  const currentStep = visibleSteps[cursor] ?? null;
  const total = visibleSteps.length;

  return {
    filterMode,
    setFilterMode,
    cursor,
    total,
    currentStep,
    stepTransition,
    initialArray,
    isPlaying,
    speed,
    setSpeed,
    togglePlay: () => {
      if (total === 0) return;
      if (cursor >= total - 1) {
        setCursorState({ cursor: 0, prevStep: null, direction: 'jump' });
        setIsPlaying(true);
      } else {
        setIsPlaying((prev) => !prev);
      }
    },
    pause: () => setIsPlaying(false),
    stepForward: () => {
      setIsPlaying(false);
      moveTo(cursor + 1);
    },
    stepBack: () => {
      setIsPlaying(false);
      moveTo(cursor - 1);
    },
    reset: () => {
      setIsPlaying(false);
      setCursorState({ cursor: 0, prevStep: null, direction: 'jump' });
    },
    jumpEnd: () => {
      setIsPlaying(false);
      setCursorState({
        cursor: Math.max(0, total - 1),
        prevStep: null,
        direction: 'jump',
      });
    },
    seek: (nextIndex: number) => {
      setIsPlaying(false);
      const maxIdx = Math.max(0, total - 1);
      const clamped = Math.max(0, Math.min(maxIdx, nextIndex));
      setCursorState({ cursor: clamped, prevStep: null, direction: 'jump' });
    },
  };
}
