import { useEffect, useState } from 'react';

/** Remember a page's selected period for the browser session. */
export function usePeriod(key, createDefault) {
  const storageKey = `hisaab:period:${key}`;
  const [period, setPeriod] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey)) ?? createDefault();
    } catch {
      return createDefault();
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(period));
    } catch {
      // Remembering the period is a convenience only.
    }
  }, [storageKey, period]);
  return [period, setPeriod];
}
