import type { MatchData } from '../types';
import { Ring, heat } from './ui';

export default function LiveHeader({ match, ball }: { match: MatchData; ball: number }) {
  const s = match.frames[ball], last = match.deliveries.slice(Math.max(0, ball - 6), ball);
  const mood = s.result ? s.result : s.pressure >= 75 ? 'Intense chase' : s.pressure >= 45 ? 'Tense chase' : 'Comfortable chase';
  return (
    <section className="lh" aria-label="Live match summary">
      <div className="lh-top"><span className="pill"><i /> {s.result ? 'FINISHED' : 'REPLAY'}</span><small>{match.venue.name}</small></div>
      <div className="lh-score">
        <div className="side"><span className="crest m">MM</span><div><b>{s.runs}/{s.wickets}</b><small>{s.overs_display} overs</small></div></div>
        <div className="vsx"><span>{s.result ?? `Need ${s.runs_needed} off ${s.balls_remaining}`}</span><small>Target {s.target} · RRR {s.required_rate.toFixed(2)}</small></div>
        <div className="side r"><span className="crest c">CC</span><div><b>{s.target - 1}</b><small>to defend</small></div></div>
      </div>
      <div className="lh-bar" role="img" aria-label={`Pressure ${s.pressure} out of 100`}><i style={{ width: `${s.pressure}%`, background: heat(s.pressure) }} /></div>
      <div className="lh-foot"><span style={{ color: heat(s.pressure) }}><b>{mood}</b> · pressure {s.pressure}/100</span>
        <div className="over-strip lite">{last.map(x => <span key={x.idx} className={`dot k-${x.kind}`}>{x.wicket ? 'W' : x.runs}</span>)}</div></div>
    </section>
  );
}
