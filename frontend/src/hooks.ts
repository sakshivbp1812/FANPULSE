import { useEffect, useState, useSyncExternalStore } from 'react';

export function useIsMobile(q = '(max-width: 820px)') {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q), f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
}

// Followed players: a tiny external store shared by every component, persisted in the browser.
const KEY = 'fp_follow', subs = new Set<() => void>();
let names: string[] = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]; } catch { return []; } })();
export const MAX_FOLLOW = 5;
export function toggleFollow(n: string) {
  names = names.includes(n) ? names.filter(x => x !== n) : [...names, n].slice(-MAX_FOLLOW);
  try { localStorage.setItem(KEY, JSON.stringify(names)); } catch { /* storage unavailable */ }
  subs.forEach(f => f());
}
export const useFollowing = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => names);
export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
