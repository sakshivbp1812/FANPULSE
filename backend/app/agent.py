"""Fan Intelligence Agent: intent -> tool calls over verified data -> grounded answer (+ optional LLM rewrite)."""
import re
from copy import deepcopy
from .engine import apply_delivery, state_delta
from .lens import fact_lines
from . import stats as stats_mod
from .llm import polish, provider
from .model import Match

BETS = re.compile(r"\b(bet|betting|odds|wager|gamble|guarantee|sure ?shot|fixed)\b", re.I)
FANTASY = re.compile(r"\b(captain|vice[- ]?captain|dream ?11|fantasy|my team|who should i (pick|choose)|best pick|watchlist|differential)\b", re.I)
PROB = re.compile(r"\b(win probability|chance|chances|who will win|likely to win|will they win|probability)\b", re.I)
GLOSSARY = {
    "free hit": "Free hit: after a front-foot no-ball, the next delivery is a free hit. The batter can only be dismissed in limited ways, such as run out.",
    "umpire": "Umpire's Call: on a DRS review, if ball-tracking shows the ball only clipping the stumps (or the original call is marginal), the on-field decision stands.",
    "net run rate": "Net run rate = (runs scored / overs faced) minus (runs conceded / overs bowled), across the tournament.",
    "nrr": "Net run rate = (runs scored / overs faced) minus (runs conceded / overs bowled), across the tournament.",
    "powerplay": "T20 powerplay: in the first 6 overs only two fielders may be outside the 30-yard circle.",
    "super over": "Super over: if a limited-overs match is tied, each side faces one over to break the tie.",
    "dls": "DLS adjusts targets when rain shortens a match. This demo does not compute DLS.",
}
SCEN = [("wicket", (0, True)), ("six", (6, False)), ("four", (4, False)), ("dot", (0, False)), ("single", (1, False))]


def what_if(m: Match, ball: int, runs: int, wicket: bool) -> dict:
    b = m.frames[ball]
    h = deepcopy(b)
    apply_delivery(h, runs, wicket)
    return {"before": b.public(), "after": h.public(), "impact": state_delta(b, h)}


def answer(m: Match, question: str, lens: str, ball: int) -> dict:
    q, tools, facts = question.lower(), [], []
    s = m.frames[ball]

    def use(name, *lines):
        tools.append(name)
        facts.extend(lines)

    if BETS.search(question):
        return {"answer": "FANPULSE does not give betting advice, odds or guarantees. It explains what is happening in the match "
                          "and how pressure changes. Ask about a moment, the required rate or a what-if.",
                "source": "policy guardrail", "tools": ["guardrail"], "facts": []}
    for key, text in GLOSSARY.items():
        if key in q:
            use("rules_glossary", text)
    use("match_state", f"Score {s.runs}/{s.wickets} after {s.overs}.{s.balls} overs, target {s.target}; need {s.runs_needed} "
        f"from {s.balls_remaining} balls; required rate {s.required_rate:.2f}, current rate {s.current_rate:.2f}; "
        f"pressure index {s.pressure} (heuristic).")
    if PROB.search(question):
        use("honesty_check", "No calibrated win-probability model exists in this demo; only the pressure index is available.")
    if ball > 0 and re.search(r"\b(why|last|just|impact|happened|that|swing|moment)\b", q):
        use("last_delivery_impact", *fact_lines(m, ball))
    d = m.deliveries[ball - 1] if ball > 0 else None
    if d and re.search(r"\b(bowler|bowling|over|economy|figures)\b", q):
        f = m.bowler_figures(d["bowler"], ball)
        use("bowler_figures", f"{f['name']} in this replay: {f['runs']}/{f['wickets']} from {f['balls']} balls.")
    if d and re.search(r"\b(batter|batsman|striker|set|form|innings)\b", q):
        f = m.batter_figures(d["batter"], ball)
        use("batter_figures", f"{f['name']} is {f['runs']} off {f['balls']} balls.")
    if re.search(r"\b(ground|venue|boundary|boundaries|pitch|stadium)\b", q):
        v = m.venue
        use("venue_facts", f"{v['name']}: straight boundary {v['straight_m']} m, square {v['square_m']} m (fictional demo venue).")
    if "what if" in q or q.startswith("if "):
        for word, (r, w) in SCEN:
            if word in q:
                x = what_if(m, ball, r, w)["after"]
                use("what_if", f"If the next ball is a {word}: {x['runs']}/{x['wickets']}, need {x['runs_needed']} from "
                    f"{x['balls_remaining']} balls, required rate {x['required_rate']:.2f}, pressure {x['pressure']}.")
                break
    if FANTASY.search(question) or provider() != "none":
        st = stats_mod.compute(m, ball)
        if FANTASY.search(question):
            use("fantasy_watchlist", *[f"{w['name']} ({w['role']}), impact {w['impact']}: {w['why']}." for w in st["watchlist"][:3]],
                st["disclaimer"])
        else:
            use("match_context", *[f"{w['name']} ({w['role']}), impact {w['impact']}: {w['why']}." for w in st["watchlist"][:3]],
                "Boundaries so far: " + ", ".join(f"{k.replace('_', ' ')} {v}" for k, v in st["boundaries"].items()) + ".",
                "Last deliveries: " + "; ".join(f"{m.label(x)} {x['batter']} {x['kind']}" for x in m.deliveries[max(0, ball - 5):ball]) + ".")
    lens_line = {"casual": "In simple terms: small swings add up quickly in a chase.",
                 "tactical": f"Tactical read: required {s.required_rate:.2f} vs current {s.current_rate:.2f} is the gap batters must close.",
                 "fantasy": "Fantasy lens: watch roles and who is on strike. No official points or picks in this demo."}.get(lens, "")
    draft_txt = " ".join(facts[-4:]) + " " + lens_line
    text, src = polish(f"ask:{m.meta['id']}:{ball}:{lens}:{q}", draft_txt, facts, lens, question)
    return {"answer": text, "source": src, "tools": tools, "facts": facts}
