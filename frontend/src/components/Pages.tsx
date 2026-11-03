import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getImpact, getStats, postAsk, postScenario } from '../api';
import type { Ctx, Snap, Stats } from '../types';
import { Card, Delta, Icon, OverBars, Ring, Worm, heat } from './ui';

const rr = (n: number) => n.toFixed(2);
function useStats(ball: number) {
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => { getStats<Stats>(ball).then(setS).catch(() => setS(null)); }, [ball]);
  return s;
}
const Watch = ({ list }: { list: any[] }) => (
  <ol className="watch">{list.map((w, i) => (
    <li key={w.name + w.role}><span className="rank">{i + 1}</span><div><b>{w.name}</b><em>{w.role}</em><small>{w.why}</small></div>
      <strong>{w.impact}</strong></li>))}</ol>
);

export function Dashboard({ ctx, stage }: { ctx: Ctx; stage: ReactNode }) {
  const { match, ball, seek } = ctx, s = match.frames[ball], st = useStats(ball), feed = match.deliveries.slice(0, ball).reverse();
  const tiles: [string, string | number, string][] = [
    ['Runs needed', s.runs_needed, `target ${s.target}`], ['Balls left', s.balls_remaining, `${s.overs_display} overs bowled`],
    ['Required rate', rr(s.required_rate), `current ${rr(s.current_rate)}`], ['Wickets in hand', 10 - s.wickets, `${s.wickets} down`]];
  return (
    <div className="dash">
      <div className="stage-col">{stage}</div>
      <Card title="Match pulse" sub="Live numbers from the match engine" cls="pulse">
        <div className="tiles">{tiles.map(([a, b, c]) => <div key={a} className="tile"><span>{a}</span><b>{b}</b><small>{c}</small></div>)}</div>
        <div className="pressure"><Ring value={s.pressure} size={84} />
          <div><b style={{ color: heat(s.pressure) }}>{s.pressure >= 75 ? 'Intense' : s.pressure >= 45 ? 'Tense' : 'Comfortable'}</b>
            <small>Chase pressure index. A transparent heuristic from required rate and wickets in hand, not a win probability.</small></div></div>
        {s.result && <p className="result">{s.result}{s.result.startsWith(s.batting) ? ` with ${10 - s.wickets} wickets in hand` : ''}</p>}
      </Card>
      <Card title="Chase chart" sub="Runs still needed, ball by ball, against the even-rate path"><Worm match={match} ball={ball} /></Card>
      <Card title="Runs by over" sub="Red bars mark an over with a wicket">{st ? <OverBars data={st.runs_by_over} /> : <p className="empty">Loading</p>}</Card>
      <Card title="Ball by ball" sub="Click a ball to jump the replay to it" cls="feed">
        {feed.length === 0 ? <p className="empty">Press Play replay to start. Key moments trigger Live Lens.</p> :
          <ol className="tl">{feed.map(d => <li key={d.idx}><button onClick={() => seek(d.video_ts)} className={`k-${d.kind}`}>
            <b>{d.label}</b><span>{d.bowler} to {d.batter}</span><i>{d.wicket ? `OUT · ${d.how}` : d.runs === 0 ? '·' : d.runs}</i></button></li>)}</ol>}
      </Card>
      <Card title="Standout players" sub="Illustrative impact score">{st && st.watchlist.length ? <Watch list={st.watchlist.slice(0, 3)} /> : <p className="empty">Appears once the replay starts.</p>}</Card>
      <Card title="Venue analysis" right={<span className="pin"><Icon n="pin" s={14} /> {st?.venue.name}</span>}>
        {st ? <VenueBlock st={st} /> : <p className="empty">Loading</p>}
      </Card>
    </div>
  );
}

function VenueBlock({ st }: { st: Stats }) {
  const b = st.boundaries, sq = b.four_square + b.six_square, str = b.four_straight + b.six_straight, tot = Math.max(1, sq + str);
  return (<>
    <div className="split"><i style={{ width: `${(sq / tot) * 100}%` }} /><i className="b" style={{ width: `${(str / tot) * 100}%` }} /></div>
    <div className="legend"><span><u className="g" />Square {sq} <small>({st.venue.square_m} m, short)</small></span><span><u className="s" />Straight {str} <small>({st.venue.straight_m} m, long)</small></span></div>
    <p className="hint">Sixes {b.six_square + b.six_straight}, fours {b.four_square + b.four_straight} so far. Shorter square boundaries make leg-side hitting cheaper here.</p>
  </>);
}

function Compare({ before, after, delta }: { before: Snap; after: Snap; delta: any }) {
  const rows: [string, string, string, ReactNode][] = [
    ['Score', `${before.runs}/${before.wickets}`, `${after.runs}/${after.wickets}`, null],
    ['Needed', `${before.runs_needed} from ${before.balls_remaining}`, `${after.runs_needed} from ${after.balls_remaining}`, <Delta a={before.runs_needed} b={after.runs_needed} lowerIsBetter />],
    ['Required rate', rr(before.required_rate), rr(after.required_rate), <Delta a={before.required_rate} b={after.required_rate} lowerIsBetter />],
    ['Pressure', String(before.pressure), String(after.pressure), <Delta a={before.pressure} b={after.pressure} lowerIsBetter />]];
  return (
    <div className="ba">{rows.map(r => (<div key={r[0]}><span>{r[0]}</span><b>{r[1]}</b><em>to</em><b>{r[2]}</b>{r[3]}</div>))}
      <small>{delta.runs_added} run(s), {delta.wickets_lost} wicket(s), {delta.balls_used} ball(s) used</small></div>
  );
}

export function Impact({ ctx }: { ctx: Ctx }) {
  const { match, ball, lens } = ctx, [sel, setSel] = useState(0), [r, setR] = useState<any>(null);
  const idx = sel && sel <= ball ? sel : match.key_moments.filter(k => k <= ball).pop() ?? 0;
  useEffect(() => { if (idx > 0) getImpact(idx, lens).then(setR).catch(() => setR(null)); else setR(null); }, [idx, lens]);
  const keys = match.key_moments.filter(k => k <= ball);
  return (
    <div className="page">
      <Card title="Impact replay" sub="How one delivery changed the match. Pick a key moment.">
        <div className="chips">{keys.map(k => { const d = match.deliveries[k - 1]; return (
          <button key={k} className={`chip k-${d.kind} ${k === idx ? 'on' : ''}`} onClick={() => setSel(k)}>{d.label} · {d.kind === 'WICKET' ? 'W' : d.runs}</button>); })}</div>
        {!r ? <p className="empty">Play the replay past a wicket, four or six to unlock impact analysis.</p> : (<>
          <div className="insight"><span className="tag">{r.kind} · {r.ball}</span><p>{r.text}</p><small>{r.source}</small></div>
          <Compare before={r.before} after={r.after} delta={r.delta} /></>)}
      </Card>
    </div>
  );
}

const PRESETS: [string, string, [number, boolean][]][] = [
  ['Dot ball', 'Bowler wins the ball', [[0, false]]], ['Single', 'Rotate the strike', [[1, false]]], ['Four', 'Boundary', [[4, false]]],
  ['Six', 'Maximum', [[6, false]]], ['Wicket', 'Batting side loses one', [[0, true]]],
  ['Big over', '6, 6, 1, 1, 1, 1', [[6, false], [6, false], [1, false], [1, false], [1, false], [1, false]]],
  ['Quiet over + wicket', '0, 1, W, 0, 1, 0', [[0, false], [1, false], [0, true], [0, false], [1, false], [0, false]]]];
export function Lab({ ctx }: { ctx: Ctx }) {
  const { ball } = ctx, [r, setR] = useState<any>(null), [name, setName] = useState(''), [err, setErr] = useState('');
  useEffect(() => { setR(null); setName(''); }, [ball]);
  const run = (n: string, b: [number, boolean][]) => { setName(n); setErr(''); postScenario(ball, b).then(setR).catch(e => setErr(e.message)); };
  return (
    <div className="page">
      <Card title="What-if lab" sub="Starting from the current ball. The replay itself never changes.">
        <div className="presets">{PRESETS.map(([n, d, b]) => <button key={n} className={n === name ? 'on' : ''} onClick={() => run(n, b)}><b>{n}</b><small>{d}</small></button>)}</div>
        {err && <p className="err" role="alert">{err}</p>}
        {r ? <><p className="say">{name}: required rate {rr(r.before.required_rate)} to {rr(r.after.required_rate)}, pressure {r.before.pressure} to {r.after.pressure}.</p>
          <Compare before={r.before} after={r.after} delta={r.delta} /></> : <p className="empty">Choose a scenario to see how the chase would change.</p>}
      </Card>
    </div>
  );
}

const ASKS = ['Why did that moment matter?', 'What is the required rate?', 'What if the next ball is a six?', 'How is the bowler doing?',
  'Who is standing out for fantasy fans?', "Explain Umpire's Call", 'What is their win probability?'];
export function Ask({ ctx }: { ctx: Ctx }) {
  const { ball, lens, chat, setChat } = ctx, [q, setQ] = useState(''), [busy, setBusy] = useState(false), end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat, busy]);
  const send = (text: string) => {
    if (text.trim().length < 2 || busy) return;
    setQ(''); setBusy(true); setChat(m => [...m, { role: 'user', text }]);
    postAsk<any>(text, lens, ball).then(r => setChat(m => [...m, { role: 'ai', text: r.answer, source: r.source, tools: r.tools, facts: r.facts }]))
      .catch(e => setChat(m => [...m, { role: 'ai', text: e.message, source: 'error' }])).finally(() => setBusy(false));
  };
  return (
    <div className="page">
      <Card title="Ask FANPULSE" sub={`Grounded in match data at ball ${ball}. Answers in ${lens} language.`} cls="chat">
        <div className="msgs" aria-live="polite">
          {chat.length === 0 && <p className="empty">Ask about this moment, the chase, the venue or a rule. Try a suggestion below.</p>}
          {chat.map((m, i) => m.role === 'user' ? <div key={i} className="m u">{m.text}</div> : (
            <div key={i} className="m a"><p>{m.text}</p>
              <div className="meta"><span className={`src ${m.source?.startsWith('AI') ? 'ai' : ''}`}>{m.source}</span>{m.tools?.map(t => <span key={t} className="tool">{t}</span>)}</div>
              {m.facts && m.facts.length > 0 && <details><summary>Facts behind this answer</summary><ul>{m.facts.map((f, j) => <li key={j}>{f}</li>)}</ul></details>}</div>))}
          {busy && <div className="m a"><p className="empty">Thinking</p></div>}<div ref={end} />
        </div>
        <div className="chips">{ASKS.map(a => <button key={a} className="chip" onClick={() => send(a)}>{a}</button>)}</div>
        <form onSubmit={e => { e.preventDefault(); send(q); }} className="composer">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Ask anything about the match" aria-label="Question" maxLength={300} />
          <button className="primary" disabled={busy} aria-label="Send"><Icon n="send" s={16} /> Ask</button>
        </form>
      </Card>
    </div>
  );
}

export function StatsPage({ ctx }: { ctx: Ctx }) {
  const s = useStats(ctx.ball);
  if (!s) return <div className="page"><p className="empty">Loading</p></div>;
  return (
    <div className="page two">
      <Card title="Batters" sub="Totals include innings before the replay window">
        <table className="tbl"><thead><tr><th>Name</th><th>Runs</th><th>Balls</th><th>SR</th><th>4s</th><th>6s</th></tr></thead>
          <tbody>{s.batters.map(x => <tr key={x.name}><th>{x.name}{x.out ? <em> out</em> : <em className="live"> in</em>}</th><td>{x.runs}</td><td>{x.balls}</td><td>{x.sr}</td><td>{x.fours}</td><td>{x.sixes}</td></tr>)}</tbody></table>
      </Card>
      <Card title="Bowlers" sub="Figures within this replay (overs 14 to 20)">
        <table className="tbl"><thead><tr><th>Name</th><th>W/R</th><th>Balls</th><th>Econ</th><th>Dots</th></tr></thead>
          <tbody>{s.bowlers.map(x => <tr key={x.name}><th>{x.name}</th><td>{x.wickets}/{x.runs}</td><td>{x.balls}</td><td>{x.econ}</td><td>{x.dots}</td></tr>)}</tbody></table>
      </Card>
      <Card title="Runs by over"><OverBars data={s.runs_by_over} /></Card>
      <Card title="Venue analysis" right={<span className="pin"><Icon n="pin" s={14} /> {s.venue.name}</span>}><VenueBlock st={s} /></Card>
    </div>
  );
}

export function Fantasy({ ctx }: { ctx: Ctx }) {
  const { ball, lens } = ctx, s = useStats(ball), [res, setRes] = useState<any>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => { setRes(null); }, [ball]);
  const explain = () => { setBusy(true); setErr('');
    postAsk('Which players are standing out for fantasy-minded fans right now, and why?', lens, ball).then(setRes).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  if (!s) return <div className="page"><p className="empty">Loading</p></div>;
  const top = Math.max(1, ...s.watchlist.map(w => w.impact));
  return (
    <div className="page">
      <Card title="Fantasy pulse" sub="Who is making the most impact in this match so far" right={<button className="primary" onClick={explain} disabled={busy || ball === 0}>{busy ? 'Thinking' : 'Explain with AI'}</button>}>
        {s.watchlist.length === 0 ? <p className="empty">Play the replay to see standout players.</p> : (
          <ol className="watch big">{s.watchlist.map((w, i) => (
            <li key={w.name + w.role}><span className="rank">{i + 1}</span><div><b>{w.name}</b><em>{w.role}</em><small>{w.why}</small>
              <div className="meter"><i style={{ width: `${(w.impact / top) * 100}%` }} /></div></div><strong>{w.impact}</strong></li>))}</ol>)}
        {err && <p className="err" role="alert">{err}</p>}
        {res && <div className="insight"><span className="tag">AI explanation</span><p>{res.answer}</p><small>{res.source}. Tools: {res.tools.join(', ')}</small></div>}
        <p className="disc">{s.disclaimer}</p>
      </Card>
    </div>
  );
}

export function Settings({ videoUrl, setVideoUrl, offset, setOffset, ai }: { videoUrl: string; setVideoUrl: (v: string) => void; offset: number; setOffset: (n: number) => void; ai: string }) {
  const on = ai && ai !== 'none';
  return (
    <div className="page two">
      <Card title="AI status"><p className="say"><span className={`src ${on ? 'ai' : ''}`}>{on ? `AI on: ${ai}` : 'AI off: rules engine'}</span></p>
        <p className="hint">{on ? 'Explanations and answers are written by the model from verified match facts. Output with an unverified number is rejected.' :
          'No LLM key is set on the server, so answers come from the deterministic engine. Add GROQ_API_KEY or GEMINI_API_KEY to the server environment to switch the LLM on.'}</p></Card>
      <Card title="Use your own video" sub="Optional. Only use video you have the rights to use.">
        <input className="txt" value={videoUrl} onChange={e => setVideoUrl(e.target.value.trim())} placeholder="https://example.com/replay.mp4" aria-label="Video URL" />
        <label className="hint">Sync offset in seconds <input className="txt sm" type="number" value={offset} onChange={e => setOffset(Number(e.target.value))} /></label>
      </Card>
      <Card title="About this demo"><p className="hint">Fictional teams, players and venue. The match is simulated ball by ball and stored in a database. No official live scores,
        fantasy points or betting advice. The impact score and pressure index are illustrative metrics.</p></Card>
    </div>
  );
}
