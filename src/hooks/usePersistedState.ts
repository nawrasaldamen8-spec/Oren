import { useEffect, useState } from 'react';

export function usePersistedState<T>(
  storageKey: string,
  deserialize: (raw: string | null) => T,
  serialize: (value: T) => string,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      return deserialize(window.localStorage.getItem(storageKey));
    } catch {
      return deserialize(null);
    }
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, serialize(state));
      } catch {
        // Ignore storage quota or private-mode failures.
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [storageKey, state, serialize]);

  return [state, setState];
}
