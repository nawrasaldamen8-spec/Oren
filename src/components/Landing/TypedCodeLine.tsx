import { useEffect, useState } from 'react';
import {
  countLeadingSpaces,
  countTokenChars,
  sliceTokens,
  type CodeToken,
} from './LandingMockData';

interface TypedCodeLineProps {
  readonly tokens: readonly CodeToken[];
  readonly liveType: boolean;
  readonly typingKey: string;
  readonly startDelayMs?: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function renderTokens(tokens: readonly CodeToken[]) {
  return tokens.map((tok, idx) =>
    tok.cls !== undefined ? (
      <span key={idx} className={`landing-tok-${tok.cls}`}>
        {tok.text}
      </span>
    ) : (
      tok.text
    ),
  );
}

export function TypedCodeLine({
  tokens,
  liveType,
  typingKey,
  startDelayMs = 240,
}: TypedCodeLineProps) {
  const totalChars = countTokenChars(tokens);
  const leadingSpaces = countLeadingSpaces(tokens);
  const shouldAnimate = liveType && !prefersReducedMotion();

  const [typedState, setTypedState] = useState<{
    readonly key: string;
    readonly visibleChars: number;
  }>({
    key: typingKey,
    visibleChars: shouldAnimate ? leadingSpaces : totalChars,
  });

  useEffect(() => {
    if (!shouldAnimate) {
      setTypedState({ key: typingKey, visibleChars: totalChars });
      return;
    }

    setTypedState({ key: typingKey, visibleChars: leadingSpaces });
    let count = leadingSpaces;
    let cancelled = false;
    let timerId = 0;

    const tick = () => {
      if (cancelled) return;
      count += 1;
      setTypedState({ key: typingKey, visibleChars: Math.min(totalChars, count) });
      if (count < totalChars) {
        timerId = window.setTimeout(tick, 20);
      }
    };

    timerId = window.setTimeout(tick, startDelayMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [shouldAnimate, typingKey, totalChars, leadingSpaces, startDelayMs]);

  const effectiveChars =
    !shouldAnimate
      ? totalChars
      : typedState.key === typingKey
        ? typedState.visibleChars
        : leadingSpaces;

  return (
    <span className="landing-typed-line">
      {renderTokens(sliceTokens(tokens, effectiveChars))}
      {shouldAnimate && <span className="landing-caret" aria-hidden="true" />}
    </span>
  );
}
