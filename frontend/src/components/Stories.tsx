import { useCallback, useEffect, useRef, useState } from 'react';
import { getCatchUp, getStats } from '../api';
import { reducedMotion, useFollowing } from '../hooks';
import type { Lang, MatchData, Side, Stats } from '../types';
import { Icon, Ring } from './ui';

type Moment = { idx: number; ball: string; kind: string; impact: number; text: string };
type Brief = { ball: number; since: number; mode: string; text: string; source: string; read_seconds: number; skipped_moments: number;
  sections: { situation: string; trend: string; watch: string; moments: Moment[] } };
type Card = { k: 'sit' } | { k: 'moment'; m: Moment } | { k: 'watch' } | { k: 'players' } | { k: 'sum' };
const DUR = 6500;
const MISSED: [string, number][] = [['1 over', 6], ['2 overs', 12], ['3 overs', 18]];

export default function Stories({ match, ball, lang, side, onReplay, onFollow, onCopilot }: { match: MatchData; ball: number; lang: Lang; side: Side;
  onReplay: (idx: number) => void; onFollow: () => void; onCopilot: () => void }) {
  const [mode, setMode] = useState<'quick' | 'full'>('quick'), [missed, setMissed] = useState(12), [b, setB] = useState<Brief | null>(null), [st, setSt] = useState<Stats | null>(null);
  const [i, setI] = useState(0), [prog, setProg] = useState(0), [paused, setPaused] = useState(reducedMotion()), [hold, setHold] = useState(false), [err, setErr] = useState(''), [msg, setMsg] = useState('');
  const down = useRef(0), fol = useFollowing(), since = Math.max(0, ball - missed);
  useEffect(() => { setErr(''); setB(null); getCatchUp<Brief>(ball, since, mode, lang, side).then(r => { setB(r); setI(0); setProg(0); }).catch(e => setErr(e.message)); }, [ball, since, mode, lang, side]);
  useEffect(() => { getStats<Stats>(ball).then(setSt).catch(() => setSt(null)); }, [ball]);
  const cards: Card[] = b ? [{ k: 'sit' }, ...b.sections.moments.map(m => ({ k: 'moment', m }) as Card), ...(b.sections.watch ? [{ k: 'watch' } as Card] : []), { k: 'players' }, { k: 'sum' }] : [];
  const n = cards.length, last = i >= n - 1;
  const go = useCallback((to: number) => { setI(Math.max(0, Math.min(n - 1, to))); setProg(0); }, [n]);
  useEffect(() => {
    if (!n || paused || hold || last) return;
    let raf = 0, t0 = performance.now() - prog * DUR;
    const tick = (t: number) => { const p = (t - t0) / DUR; if (p >= 1) { go(i + 1); return; } setProg(p); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i, n, paused, hold, last]);  // eslint-disable-line react-hooks/exhaustive-deps
  const tap = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button,a,summary,details') || Date.now() - down.current > 280) return;
    const r = e.currentTarget.getBoundingClientRect(); go(e.clientX - r.left < r.width * 0.3 ? i - 1 : i + 1);
  };
  const key = (e: React.KeyboardEvent) => { if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); else if (e.key === ' ') { e.preventDefault(); setPaused(p => !p); } };
  const link = `${location.origin}/?catchup=${ball}&lang=${lang}&side=${side}&mode=${mode}`;
  const share = async () => { try { if (navigator.share) await navigator.share({ title: 'FANPULSE catch-up', text: b?.text, url: link }); else { await navigator.clipboard.writeText(`${b?.text}\n${link}`); setMsg('Copied'); } } catch { setMsg('Not shared'); } };
  const speak = () => { if (!b || !('speechSynthesis' in window)) return; window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(b.text); u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'; window.speechSynthesis.speak(u); };
  const s = match.frames[ball], c = cards[i];
  const lines = fol.map(name => {
    const bt = st?.batters.find(x => x.name === name), bw = st?.bowlers.find(x => x.name === name);
    return bt ? { name, line: `${bt.runs} off ${bt.balls}${bt.out ? ', out' : ', batting'}`, impact: bt.impact } : bw ? { name, line: `${bw.wickets}/${bw.runs} from ${bw.balls} balls`, impact: bw.impact } : { name, line: 'not played yet', impact: 0 };
  });
  return (
    <section className="stories" aria-label="Catch me up story">
      <div className="srow"><b className="lbl">I last looked</b>{MISSED.filter(([, v]) => v <= Math.max(6, ball)).map(([l, v]) => <button key={l} className={`chip ${missed === v ? 'on' : ''}`} onClick={() => setMissed(v)}>{l} ago</button>)}
        <span className="grow" /><button className={`chip ${mode === 'quick' ? 'on' : ''}`} onClick={() => setMode('quick')}>30 s</button><button className={`chip ${mode === 'full' ? 'on' : ''}`} onClick={() => setMode('full')}>2 min</button></div>
      {err && <p className="err" role="alert">{err}</p>}
      {!b && !err && <div className="story skel" aria-busy="true" />}
      {b && c && (
        <div className={`story sc-${c.k}${c.k === 'moment' ? ' m-' + c.m.kind : ''}`} tabIndex={0} onKeyDown={key} onClick={tap} onPointerDown={() => { down.current = Date.now(); setHold(true); }}
          onPointerUp={() => setHold(false)} onPointerLeave={() => setHold(false)} onPointerCancel={() => setHold(false)} aria-roledescription="carousel" aria-label={`Card ${i + 1} of ${n}`}>
          <div className="segs" aria-hidden="true">{cards.map((_, k) => <i key={k}><b style={{ width: k < i ? '100%' : k === i ? `${(last ? 1 : prog) * 100}%` : '0%' }} /></i>)}</div>
          <button className="pp" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Resume auto-advance' : 'Pause auto-advance'}><Icon n={paused ? 'play' : 'pause'} s={14} /></button>
          {c.k === 'sit' && <div className="sc-in"><span className="kick">WHERE WE ARE · {s.overs_display} OV</span>
            <div className="huge"><b>{s.runs}/{s.wickets}</b></div>
            <p className="line">Need <b>{s.runs_needed}</b> from <b>{s.balls_remaining}</b> balls</p>
            <div className="trio"><div><span>Required</span><b>{s.required_rate.toFixed(2)}</b></div><div><span>Current</span><b>{s.current_rate.toFixed(2)}</b></div><div className="ringc"><Ring value={s.pressure} size={70} /><span>Pressure</span></div></div>
            <p className="cap">{b.sections.trend || (b.sections.moments.length ? '' : 'Nothing major since you last looked.')}</p></div>}
          {c.k === 'moment' && (() => { const f0 = match.frames[c.m.idx - 1], f1 = match.frames[c.m.idx]; return <div className="sc-in"><span className="kick">YOU MISSED · OVER {c.m.ball}</span>
            <div className="huge kind"><b>{c.m.kind === 'WICKET' ? 'WICKET' : c.m.kind}</b></div><p className="quote">{c.m.text}</p>
            <div className="ba2"><div><span>Needed</span><b>{f0.runs_needed}</b></div><i>to</i><div><span>Now</span><b>{f1.runs_needed}</b></div><div className="sep" /><div><span>Pressure</span><b>{f0.pressure}</b></div><i>to</i><div><span>Now</span><b>{f1.pressure}</b></div></div>
            <button className="solid" onClick={() => onReplay(c.m.idx)}><Icon n="play" s={14} /> Replay this moment</button></div>; })()}
          {c.k === 'watch' && <div className="sc-in"><span className="kick">WHAT TO WATCH</span><div className="huge kind"><b>NEXT BALL</b></div><p className="quote">{b.sections.watch}</p></div>}
          {c.k === 'players' && <div className="sc-in"><span className="kick">YOUR PLAYERS</span>
            {lines.length === 0 ? <><div className="huge kind"><b>FOLLOW</b></div><p className="quote">Pick up to five players and they will appear here every time you catch up.</p><button className="solid" onClick={onFollow}><Icon n="star" s={14} /> Choose players</button></>
              : <ol className="plist">{lines.map(l => <li key={l.name}><b>{l.name}</b><span>{l.line}</span><strong>{l.impact}</strong></li>)}</ol>}</div>}
          {c.k === 'sum' && <div className="sc-in"><span className="kick">IN SHORT</span><p className="quote sm">{b.text}</p>
            <div className="meta"><span className={`src ${b.source.startsWith('AI') ? 'ai' : ''}`}>{b.source}</span><span className="tag">~{b.read_seconds}s read</span></div>
            <div className="acts"><button className="solid" onClick={share}><Icon n="send" s={14} /> Share</button><button className="ghost2" onClick={speak}><Icon n="speaker" s={14} /> Listen</button><button className="ghost2" onClick={onCopilot}><Icon n="sparkle" s={14} /> Ask Copilot</button>{msg && <small>{msg}</small>}</div></div>}
        </div>)}
      <p className="hint stories-hint">Tap the right side for next, left for back. Hold to pause. Arrow keys work too.</p>
    </section>
  );
}
