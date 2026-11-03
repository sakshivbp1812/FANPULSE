import { useEffect, useRef, useState } from 'react';
import { getHealth, getLens, getMatch } from './api';
import { Ask, Dashboard, Fantasy, Impact, Lab, Settings, StatsPage } from './components/Pages';
import { Icon, Ring } from './components/ui';
import type { Ctx, Insight, Lens, MatchData, Msg } from './types';

type Page = 'dashboard' | 'impact' | 'lab' | 'ask' | 'stats' | 'fantasy' | 'settings';
const NAV: [Page, string, string][] = [['dashboard', 'Match room', 'grid'], ['impact', 'Impact replay', 'pulse'], ['lab', 'What-if lab', 'flask'],
  ['ask', 'Ask FANPULSE', 'chat'], ['stats', 'Stats centre', 'bars'], ['fantasy', 'Fantasy pulse', 'star'], ['settings', 'Settings', 'gear']];
const LENSES: [Lens, string][] = [['casual', 'Casual'], ['tactical', 'Tactical'], ['fantasy', 'Fantasy']];

function LensCard({ note, onClose, toast }: { note: Insight; onClose: () => void; toast?: boolean }) {
  return (
    <aside className={`lens ${toast ? 'toast' : ''}`} role="status" aria-live="polite">
      <div className="lens-h"><span className="live"><Icon n="bolt" s={13} /> LIVE LENS</span><span className={`tag k-${note.kind}`}>{note.ball} · {note.kind}</span>
        <button onClick={onClose} aria-label="Dismiss insight">Close</button></div>
      <p>{note.text}</p><small>{note.source}</small>
    </aside>
  );
}

export default function App() {
  const [match, setMatch] = useState<MatchData | null>(null), [err, setErr] = useState('');
  const [t, setT] = useState(0), [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(2);
  const [page, setPage] = useState<Page>('dashboard'), [lens, setLens] = useState<Lens>('casual');
  const [videoUrl, setVideoUrl] = useState(''), [offset, setOffset] = useState(0), [ai, setAi] = useState('');
  const [note, setNote] = useState<Insight | null>(null), [dismissed, setDismissed] = useState(-1), [chat, setChat] = useState<Msg[]>([]);
  const tRef = useRef(0), video = useRef<HTMLVideoElement>(null);
  tRef.current = t;
  useEffect(() => { getMatch<MatchData>().then(setMatch).catch(e => setErr(e.message)); getHealth<{ ai_provider: string }>().then(h => setAi(h.ai_provider)).catch(() => {}); }, []);
  const dur = match?.duration ?? 0;
  useEffect(() => {  // simulated broadcast clock
    if (!playing || videoUrl || !match) return;
    const id = setInterval(() => setT(v => { const n = v + 0.1 * speed; if (n >= dur) { setPlaying(false); return dur; } return n; }), 100);
    return () => clearInterval(id);
  }, [playing, speed, videoUrl, match, dur]);
  const ball = match ? match.deliveries.filter(d => d.video_ts <= t).length : 0;
  useEffect(() => {  // event-driven Live Lens: fires when the playhead enters a new delivery or the lens changes
    if (!match || ball === 0) { setNote(null); return; }
    const ac = new AbortController();
    getLens<Insight>(tRef.current, lens, ac.signal).then(r => setNote(r.triggerAlert ? r : null)).catch(() => {});
    return () => ac.abort();
  }, [ball, lens, match]);

  if (err) return <main className="boot"><p className="err">Could not load the match. {err}. Check that the API is running.</p></main>;
  if (!match) return <main className="boot"><div className="spin" /><p>Loading FANPULSE</p></main>;

  const s = match.frames[ball], d = ball > 0 ? match.deliveries[ball - 1] : null;
  const seek = (ts: number) => { setT(ts + 0.5); if (video.current) video.current.currentTime = ts + 0.5 - offset; };
  const nextKey = match.deliveries.find(x => x.key && x.video_ts > t + 0.5);
  const ctx: Ctx = { match, ball, t, lens, seek, chat, setChat };
  const showNote = note && note.idx !== dismissed;

  const stage = (
    <div className="stagecard">
      <div className="stage">
        {videoUrl ? <video ref={video} src={videoUrl} controls onTimeUpdate={e => setT(e.currentTarget.currentTime + offset)} /> : (
          <div className="sim">
            <div className="sim-top"><span className="live"><i /> REPLAY</span><span>Overs 14.0 to 20.0 · {match.venue.name}</span></div>
            {d ? (<>
              <p className="sim-over">Over {d.label}</p><p className="sim-call">{d.bowler} to {d.batter}</p>
              <p className={`sim-result k-${d.kind}`}>{d.kind === 'WICKET' ? 'OUT' : d.runs === 0 ? 'DOT' : d.kind === 'FOUR' || d.kind === 'SIX' ? d.kind : `${d.runs} RUN${d.runs > 1 ? 'S' : ''}`}</p>
              <p className="sim-how">{d.wicket ? d.how : d.region ? (d.region === 's' ? 'Over the short square boundary' : 'Down the ground') : ''}</p>
              <div className="over-strip">{match.deliveries.filter(x => x.over === d.over && x.idx <= d.idx).map(x => <span key={x.idx} className={`dot k-${x.kind}`}>{x.wicket ? 'W' : x.runs}</span>)}</div>
            </>) : (<><p className="sim-call big">Mumbai Meteors need 70 from 36</p>
              <button className="cta" onClick={() => setPlaying(true)}><Icon n="play" s={18} /> Play replay</button>
              <p className="sim-how">Live Lens explains every wicket, four and six as it happens</p></>)}
          </div>)}
        {showNote && <LensCard note={note!} onClose={() => setDismissed(note!.idx!)} />}
      </div>
    </div>
  );

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><span className="logo"><Icon n="pulse" s={18} /></span><b>FANPULSE</b><small>2.0</small></div>
        <nav aria-label="Sections">{NAV.map(([k, n, i]) => <button key={k} className={page === k ? 'on' : ''} onClick={() => setPage(k)} aria-current={page === k ? 'page' : undefined}><Icon n={i} />{n}</button>)}</nav>
        <div className="side-f">
          <span className={`src ${ai && ai !== 'none' ? 'ai' : ''}`}>{ai && ai !== 'none' ? `AI on: ${ai}` : 'AI off: rules engine'}</span>
          <span className="sim-badge">{match.meta.data_mode}</span>
        </div>
      </aside>
      <div className="main">
        <header className="bug">
          <div className="teams">
            <div className="team"><span className="crest m">MM</span><div><b>{s.runs}/{s.wickets}</b><small>{s.overs_display} ov</small></div></div>
            <div className="vs"><b>{s.result ? s.result : `Need ${s.runs_needed} off ${s.balls_remaining}`}</b><small>Target {s.target} · RRR {s.required_rate.toFixed(2)}</small></div>
            <div className="team r"><span className="crest c">CC</span><div><b>Chennai Comets</b><small>defending {s.target - 1}</small></div></div>
          </div>
          <Ring value={s.pressure} size={52} />
          <div className="ctrl">
            <button className="primary" onClick={() => setPlaying(p => !p)} disabled={!!videoUrl} aria-label={playing ? 'Pause' : 'Play replay'}><Icon n={playing ? 'pause' : 'play'} s={16} />{playing ? 'Pause' : t > 0 ? 'Resume' : 'Play'}</button>
            <input type="range" min={0} max={dur} step={0.5} value={t} aria-label="Replay position" onChange={e => { const v = Number(e.target.value); setT(v); if (video.current) video.current.currentTime = v - offset; }} />
            <button onClick={() => setSpeed(x => (x === 1 ? 2 : x === 2 ? 4 : 1))} disabled={!!videoUrl} aria-label="Playback speed">{speed}x</button>
            <button onClick={() => nextKey && seek(nextKey.video_ts)} disabled={!nextKey}><Icon n="next" s={14} /> Next key moment</button>
          </div>
        </header>
        <div className="lensbar" role="radiogroup" aria-label="Explain it as"><span>Explain it as</span>
          {LENSES.map(([k, n]) => <button key={k} role="radio" aria-checked={lens === k} className={lens === k ? 'on' : ''} onClick={() => setLens(k)}>{n}</button>)}</div>
        <main className="content">
          {page === 'dashboard' && <Dashboard ctx={ctx} stage={stage} />}
          {page === 'impact' && <Impact ctx={ctx} />}
          {page === 'lab' && <Lab ctx={ctx} />}
          {page === 'ask' && <Ask ctx={ctx} />}
          {page === 'stats' && <StatsPage ctx={ctx} />}
          {page === 'fantasy' && <Fantasy ctx={ctx} />}
          {page === 'settings' && <Settings videoUrl={videoUrl} setVideoUrl={setVideoUrl} offset={offset} setOffset={setOffset} ai={ai} />}
        </main>
        {page !== 'dashboard' && showNote && <LensCard toast note={note!} onClose={() => setDismissed(note!.idx!)} />}
        <footer>Simulated match for demonstration. Not official scores, fantasy points or betting advice.</footer>
      </div>
    </div>
  );
}
