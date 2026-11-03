export type Snap = {
  runs: number; wickets: number; overs: number; balls: number; target: number; batting: string; bowling: string;
  overs_display: string; balls_remaining: number; runs_needed: number; current_rate: number; required_rate: number;
  pressure: number; result: string | null;
};
export type Delivery = {
  idx: number; label: string; over: number; ball: number; bowler: string; batter: string; runs: number; wicket: boolean;
  how: string | null; kind: string; region: string | null; video_ts: number; key: boolean;
};
export type MatchData = {
  meta: { id: string; title: string; batting: string; bowling: string; target: number; data_mode: string };
  venue: { name: string; straight_m: number; square_m: number };
  deliveries: Delivery[]; frames: Snap[]; key_moments: number[]; duration: number;
};
export type Lens = 'casual' | 'tactical' | 'fantasy';
export type Insight = { triggerAlert: boolean; ball?: string; idx?: number; text?: string; source?: string; kind?: string };
export type Delta = { runs_added: number; wickets_lost: number; balls_used: number; pressure_before: number; pressure_after: number; required_rate_before: number; required_rate_after: number };
export type Msg = { role: 'user' | 'ai'; text: string; source?: string; tools?: string[]; facts?: string[] };
export type Ctx = { match: MatchData; ball: number; t: number; lens: Lens; seek: (ts: number) => void; chat: Msg[]; setChat: (f: (m: Msg[]) => Msg[]) => void };
export type Stats = { batters: any[]; bowlers: any[]; runs_by_over: { over: number; runs: number; wickets: number }[]; boundaries: Record<string, number>;
  venue: { name: string; straight_m: number; square_m: number }; watchlist: any[]; disclaimer: string };
