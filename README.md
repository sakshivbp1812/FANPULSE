# FANPULSE 2.0 - the AI-native cricket companion

![FANPULSE dashboard](docs/screenshot-dashboard.png)

**Full setup, LLM, GitHub and Render steps: [docs/SETUP_AND_DEPLOY.md](docs/SETUP_AND_DEPLOY.md)**

One product, four connected experiences, all driven by one event-sourced match timeline:

1. **Match Intelligence** - score, required rate, a transparent chase-pressure index, ball-by-ball timeline, run-chase chart.
2. **Cricket Live Lens** - replay with a floating "lower third" that explains each key moment (wickets, fours, sixes) using the match database, in casual, tactical or fantasy-minded language.
3. **Stats Centre and Fantasy Pulse** - runs by over, batter and bowler tables, venue analysis, and standout players with an illustrative impact score (not official Dream11 points).
4. **Fan Intelligence Agent** - ask questions, run what-if scenarios, get rule explainers. Every answer lists the tools and facts it used.

> **Data honesty:** fictional teams, players and venue; simulated replay. No official live scores, video, fantasy points or betting advice. You can attach your own licensed video and sync it with an offset.

## Run locally
```bash
# terminal 1
cd backend && python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000
# terminal 2
cd frontend && npm install && npm run dev        # http://localhost:5173 (proxies /api to :8000)
```
Tests: `cd backend && pytest -q` (14 tests). Frontend: `cd frontend && npm run build`.

## Deploy (one URL, about 10 minutes)
1. Push this folder to a new GitHub repo.
2. Render.com -> New -> Blueprint (or Web Service, runtime Docker) -> pick the repo. `render.yaml` and `Dockerfile` do the rest.
3. Add a free `GROQ_API_KEY` (console.groq.com) or `GEMINI_API_KEY` (aistudio.google.com) in Render's Environment tab to switch the LLM on (header chip shows "AI on"). Without a key the app falls back to its grounded rules engine. Anthropic and OpenAI keys also work.
4. Open `https://<your-service>.onrender.com`, check `/health`, play the replay, and put that URL in the form. (Free instances sleep; open it once before submitting.)

Railway/Fly work with the same Dockerfile. Docker locally: `docker build -t fanpulse . && docker run -p 8000:8000 fanpulse`.

## Design decisions
- **The engine owns every number; AI only explains.** LLM output is rejected if it contains any number not present in the verified facts, then the deterministic text is shown.
- **Event-sourced:** deliveries are stored ball by ball (SQLite); every state is a replay of them, so Live Lens, impact, what-if and the agent can never disagree.
- **Event-driven overlay:** Live Lens calls the API when the playhead enters a new delivery (not on a timer), and results are cached.
- **Honest metrics:** the pressure index is a labelled heuristic, not a win probability; the agent says so when asked.
- **Safe to publish:** per-IP rate limit, input validation, key only on the server, CI on every push.
See `docs/ARCHITECTURE.md` for scaling to millions of fans and `docs/SUBMISSION.md` for the form answers.
