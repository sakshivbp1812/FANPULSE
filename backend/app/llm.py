"""Optional LLM layer. The app works fully without a key; with one, answers are rewritten from verified facts
and rejected if they contain any number that is not in those facts (hallucination guard)."""
import os
import re
import httpx
from . import db

NUM = re.compile(r"\d+(?:\.\d+)?")
SYSTEM = ("You are FANPULSE, a cricket explainer. Use ONLY the FACTS provided. Never add players, numbers, events, "
          "probabilities, fantasy picks or betting advice. Keep it under 80 words, plain language.")


OPENAI_LIKE = {  # provider: (url, key env, model env, default model)
    "groq": ("https://api.groq.com/openai/v1/chat/completions", "GROQ_API_KEY", "GROQ_MODEL", "llama-3.1-8b-instant"),
    "openai": ("https://api.openai.com/v1/chat/completions", "OPENAI_API_KEY", "OPENAI_MODEL", "gpt-4o-mini"),
}
KEYS = {"anthropic": "ANTHROPIC_API_KEY", "gemini": "GEMINI_API_KEY", "groq": "GROQ_API_KEY", "openai": "OPENAI_API_KEY"}


def provider() -> str:
    """AI_PROVIDER can force one; otherwise the first provider with a key (groq and gemini have free tiers)."""
    forced = os.getenv("AI_PROVIDER", "")
    if forced in KEYS and os.getenv(KEYS[forced]):
        return forced
    return next((p for p, k in KEYS.items() if os.getenv(k)), "none")


def grounded(answer: str, facts: str) -> bool:
    """True only if every number in the answer also appears in the verified facts."""
    return set(NUM.findall(answer)) <= set(NUM.findall(facts))


def _call(prompt: str):
    p = provider()
    try:
        if p == "anthropic":
            r = httpx.post("https://api.anthropic.com/v1/messages", timeout=12, headers={
                "x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01"},
                json={"model": os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5"), "max_tokens": 250,
                      "system": SYSTEM, "messages": [{"role": "user", "content": prompt}]})
            r.raise_for_status()
            return r.json()["content"][0]["text"].strip()
        if p == "gemini":
            model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
            r = httpx.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", timeout=12,
                           headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]},
                           json={"systemInstruction": {"parts": [{"text": SYSTEM}]},
                                 "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                                 "generationConfig": {"temperature": 0.2, "maxOutputTokens": 250}})
            r.raise_for_status()
            return r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
        if p in OPENAI_LIKE:
            url, key, model, default = OPENAI_LIKE[p]
            r = httpx.post(url, timeout=12, headers={"Authorization": f"Bearer {os.environ[key]}"},
                           json={"model": os.getenv(model, default), "temperature": 0.2, "max_tokens": 250,
                                 "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}]})
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"].strip()
    except Exception:
        return None
    return None


def polish(cache_key: str, draft: str, facts: list, lens: str, question: str = ""):
    """Return (text, source). Falls back to the deterministic draft on any failure or ungrounded output."""
    if provider() == "none":
        return draft, "grounded rules engine"
    with db.conn() as c:
        row = c.execute("SELECT text FROM insight_cache WHERE k=?", (cache_key,)).fetchone()
    if row:
        return row["text"], f"AI ({provider()}), cached"
    facts_txt = "\n".join(facts)
    out = _call(f"Fan lens: {lens}\nFACTS:\n{facts_txt}\nDRAFT:\n{draft}\nQuestion: {question or 'Explain this moment.'}\n"
                "Rewrite the draft (or answer the question) using only the facts.")
    if not out or not grounded(out, facts_txt + " " + draft):
        return draft, "grounded rules engine (AI output rejected or unavailable)"
    with db.conn() as c:
        c.execute("INSERT OR REPLACE INTO insight_cache VALUES(?,?)", (cache_key, out))
    return out, f"AI ({provider()}), verified against facts"
