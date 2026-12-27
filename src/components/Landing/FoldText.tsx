import { useEffect, useState } from 'react';

interface FoldTextProps {
  readonly text: string;
  readonly as?: 'h2' | 'p';
  readonly delayMs?: number;
  readonly className?: string;
}

interface FoldState {
  readonly current: string;
  readonly prev: string | null;
  readonly animId: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function FoldText({ text, as = 'h2', delayMs = 0, className }: FoldTextProps) {
  const [state, setState] = useState<FoldState>({
    current: text,
    prev: null,
    animId: 0,
  });

  if (text !== state.current) {
    setState((prev) => ({
      current: text,
      prev: prefersReducedMotion() ? null : prev.current,
      animId: prev.animId + 1,
    }));
  }

  useEffect(() => {
    if (state.prev === null) return;
    const timer = window.setTimeout(() => {
      setState((prev) => (prev.animId === state.animId ? { ...prev, prev: null } : prev));
    }, 280 + delayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [state.animId, state.prev, delayMs]);

  const Tag = as;
  const wrapperCls = className ? `landing-fold ${className}` : 'landing-fold';
  const incomingCls = state.animId > 0 ? 'landing-fold-layer is-in' : 'landing-fold-layer';

  return (
    <Tag className={wrapperCls}>
      {state.prev !== null && (
        <span key={`out-${state.animId}`} className="landing-fold-layer is-out" aria-hidden="true">
          {state.prev}
        </span>
      )}
      <span
        key={`in-${state.animId}`}
        className={incomingCls}
        style={state.animId > 0 && delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
      >
        {state.current}
      </span>
    </Tag>
  );
}
