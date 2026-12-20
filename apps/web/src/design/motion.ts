import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function systemPrefersReduced(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(QUERY).matches;
}

/**
 * Reduced motion: the player's own setting wins when it is set (true or false).
 * Only when it is unset (null/undefined) does the operating system preference apply.
 */
export function resolveReducedMotion(setting: boolean | null | undefined, system: boolean): boolean {
  return setting ?? system;
}

export function useReducedMotion(setting: boolean | null | undefined): boolean {
  const [system, setSystem] = useState(systemPrefersReduced);
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq?.addEventListener) return;
    const on = () => setSystem(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return resolveReducedMotion(setting, system);
}
