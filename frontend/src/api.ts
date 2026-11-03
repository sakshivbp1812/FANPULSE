const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
export const MATCH_ID = 'demo-t20-chase';

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { headers: { 'Content-Type': 'application/json' }, ...init });
  if (!r.ok) throw new Error(r.status === 429 ? 'Too many requests. Wait a minute and try again.' : `Request failed (${r.status})`);
  return r.json() as Promise<T>;
}
export const getMatch = <T,>() => call<T>(`/api/matches/${MATCH_ID}`);
export const getLens = <T,>(t: number, lens: string, signal?: AbortSignal) =>
  call<T>(`/api/matches/${MATCH_ID}/lens?t=${t.toFixed(1)}&lens=${lens}`, { signal });
export const getImpact = <T,>(ball: number, lens: string) => call<T>(`/api/matches/${MATCH_ID}/impact?ball=${ball}&lens=${lens}`);
export const postScenario = <T,>(ball: number, balls: [number, boolean][]) =>
  call<T>(`/api/matches/${MATCH_ID}/scenario`, { method: 'POST', body: JSON.stringify({ ball, balls }) });
export const postAsk = <T,>(question: string, lens: string, ball: number) =>
  call<T>(`/api/matches/${MATCH_ID}/ask`, { method: 'POST', body: JSON.stringify({ question, lens, ball }) });
export const getStats = <T,>(ball: number) => call<T>(`/api/matches/${MATCH_ID}/stats?ball=${ball}`);
export const getHealth = <T,>() => call<T>('/health');
