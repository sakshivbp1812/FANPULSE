"""Live Lens: turns a key delivery into a grounded, fan-friendly insight."""
from .engine import state_delta
from .llm import polish
from .model import Match

LENSES = ("casual", "tactical", "fantasy")
WINDOW_S = 12  # a key moment stays "live" for this many video seconds


def facts_for(m: Match, i: int) -> dict:
    d, b, a = m.deliveries[i - 1], m.frames[i - 1], m.frames[i]
    nxt = m.deliveries[i] if i < len(m.deliveries) else None
    return {"d": d, "before": b, "after": a, "delta": state_delta(b, a), "next": nxt,
            "bowler": m.bowler_figures(d["bowler"], i), "batter": m.batter_figures(d["batter"], i)}


def fact_lines(m: Match, i: int) -> list:
    f = facts_for(m, i)
    d, b, a, x = f["d"], f["before"], f["after"], f["delta"]
    lines = [f"Ball {m.label(d)}: {d['bowler']} to {d['batter']}, {d['kind']}"
             + (f" ({d['how']})" if d["how"] else "") + f", {d['runs']} run(s).",
             f"Before: {b.runs}/{b.wickets}, need {b.runs_needed} from {b.balls_remaining} balls, required rate {b.required_rate:.2f}.",
             f"After: {a.runs}/{a.wickets}, need {a.runs_needed} from {a.balls_remaining} balls, required rate {a.required_rate:.2f}.",
             f"Chase pressure index (heuristic, not a win probability) moved {x['pressure_before']} to {x['pressure_after']}.",
             f"{d['bowler']} in this replay: {f['bowler']['runs']}/{f['bowler']['wickets']} from {f['bowler']['balls']} balls.",
             f"{d['batter']} now {f['batter']['runs']} off {f['batter']['balls']} balls."]
    if d["region"]:
        v = m.venue
        lines.append(f"Venue ({v['name']}): square boundaries {v['square_m']} m, straight {v['straight_m']} m; "
                     f"this boundary went {'square' if d['region'] == 's' else 'straight'}.")
    return lines


def draft(m: Match, i: int, lens: str) -> str:
    f = facts_for(m, i)
    d, b, a, x, v = f["d"], f["before"], f["after"], f["delta"], m.venue
    if d["kind"] == "WICKET":
        core = (f"{d['batter']} is out ({d['how']}) off {d['bowler']}. {a.wickets} down, {a.runs_needed} needed "
                f"from {a.balls_remaining} balls at {a.required_rate:.2f} an over.")
    else:
        core = (f"{d['batter']} hits a {d['kind'].lower()} off {d['bowler']}. Need {a.runs_needed} from "
                f"{a.balls_remaining}; required rate {b.required_rate:.2f} to {a.required_rate:.2f}.")
    if d["region"] == "s":
        core += f" Square boundaries here are short ({v['square_m']} m)."
    if d["region"] == "t":
        core += f" Straight boundary is long ({v['straight_m']} m), so that carried well."
    nb = f["next"]["batter"] if f["next"] else None
    if lens == "tactical":
        return core + (f" Pressure {x['pressure_before']} to {x['pressure_after']}. {d['bowler']}: "
                       f"{f['bowler']['runs']}/{f['bowler']['wickets']} from {f['bowler']['balls']} balls in this replay.")
    if lens == "fantasy":
        who = f"{nb} is next on strike; {d['batter']} finishes on {f['batter']['runs']}." if d["wicket"] and nb else \
            f"{d['batter']} is on {f['batter']['runs']} off {f['batter']['balls']}."
        return core + f" Role watch: {who} (No points or picks: this is simulated data.)"
    why = "A new batter walks in, so the next balls are risky." if d["wicket"] else \
        ("That takes a big bite out of the target." if d["runs"] == 6 else "Every boundary eases the pressure.")
    return core + " " + why


def insight(m: Match, i: int, lens: str) -> dict:
    lens = lens if lens in LENSES else "casual"
    text, src = polish(f"{m.meta['id']}:{i}:{lens}", draft(m, i, lens), fact_lines(m, i), lens)
    return {"ball": m.label(m.deliveries[i - 1]), "idx": i, "text": text, "source": src,
            "kind": m.deliveries[i - 1]["kind"], "facts": fact_lines(m, i)}


def at_time(m: Match, t: float, lens: str) -> dict:
    i = m.ball_at(t)
    if i == 0:
        return {"triggerAlert": False}
    d = m.deliveries[i - 1]
    if not d["key"] or t - d["video_ts"] > WINDOW_S:
        return {"triggerAlert": False, "ball_idx": i}
    return {"triggerAlert": True, "ball_idx": i, **insight(m, i, lens)}
