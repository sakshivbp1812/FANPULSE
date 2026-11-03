# FANPULSE 2.0 - setup, LLM, GitHub, Render (follow in order)

## 0. Install once
- Python 3.10+ (python.org; on Windows tick "Add Python to PATH")
- Node.js 20 LTS (nodejs.org)
- Git (git-scm.com) and a free GitHub account
Check: `python --version`, `node --version`, `git --version` (use `python3` on Mac/Linux).

## 1. Run on your laptop (two terminals)
**Terminal 1 - backend**
```
cd FANPULSE/backend
python -m venv .venv
# Windows PowerShell:  .venv\Scripts\Activate.ps1      (if blocked: Set-ExecutionPolicy -Scope Process Bypass)
# Mac/Linux:           source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```
Open http://localhost:8000/health -> `{"status":"ok","ai_provider":"none"}`.

**Terminal 2 - frontend**
```
cd FANPULSE/frontend
npm install
npm run dev
```
Open http://localhost:5173 (the dev server forwards /api to port 8000, so nothing else to connect).

Run the tests: `cd backend && python -m pytest -q` (14 should pass).

## 2. Turn the LLM on (free)
1. Groq: console.groq.com -> API Keys -> Create key. (Or Gemini: aistudio.google.com/apikey.)
2. Stop the backend (Ctrl+C), set the key in that terminal, start it again:
   - Windows PowerShell: `$env:GROQ_API_KEY="paste-key"` then `python -m uvicorn app.main:app --reload --port 8000`
   - Mac/Linux: `export GROQ_API_KEY="paste-key"` then the same uvicorn command
   - Gemini instead: `GEMINI_API_KEY`
3. Reload the app. The sidebar chip changes to **AI on: groq**. /health shows `"ai_provider":"groq"`.
4. Play the replay: the Live Lens source line now says "AI (groq), verified against facts".
Never paste the key into code, GitHub, screenshots or the form.

## 3. Push to GitHub
1. github.com -> New repository -> name `fanpulse` -> Public -> Create (do not add a README).
2. In the unzipped FANPULSE folder:
```
git init
git add .
git commit -m "FANPULSE 2.0"
git branch -M main
git remote add origin https://github.com/<your-username>/fanpulse.git
git push -u origin main
```
(No git? On the repo page click "uploading an existing file" and drag in the contents of FANPULSE: Dockerfile, render.yaml, backend, frontend, docs. Not node_modules.)
3. The repo root must show `Dockerfile` and `render.yaml` directly.

## 4. Deploy on Render (one URL for UI + API)
1. render.com -> sign up with GitHub.
2. New -> Blueprint -> pick `fanpulse` -> Apply. (Or New -> Web Service -> pick repo -> Language: Docker -> Instance: Free.)
3. Wait for "Live" (3-6 minutes the first time).
4. Open `https://<name>.onrender.com/health` -> status ok.
5. Service -> Environment -> add `GROQ_API_KEY` (or `GEMINI_API_KEY`) -> Save. It redeploys in about a minute.
6. Open the main URL. The chip must say "AI on". Play the replay, try every page.
7. Copy the URL into `1_FANPULSE_Artifact_Link.docx` with your GitHub link.

## 5. Final check before the Google Form
- [ ] URL opens in a private/incognito window and on your phone
- [ ] Chip says AI on; a Live Lens card shows "AI (...)" as its source
- [ ] All seven pages work: Match room, Impact replay, What-if lab, Ask, Stats centre, Fantasy pulse, Settings
- [ ] Link document has the real URLs (no yellow placeholders)
- [ ] Open the URL again a few minutes before submitting (free instances sleep)

## Troubleshooting
| Problem | Fix |
|---|---|
| `uvicorn` not found | use `python -m uvicorn ...` and make sure the virtual environment is activated |
| PowerShell blocks activation | `Set-ExecutionPolicy -Scope Process Bypass` then activate again |
| Frontend says "Could not load the match" | the backend is not running on port 8000 |
| Render build fails at `npm ci` | `frontend/package-lock.json` was not uploaded |
| Render URL says Not Found | the Docker build did not copy the frontend; read the build log |
| Chip still says AI off on Render | key name typed wrong, or no redeploy yet; check Environment |
| AI on but answers say "rejected or unavailable" | model name changed; set `GROQ_MODEL` / `GEMINI_MODEL` to a current model from the provider docs |
| 429 "Too many requests" | the demo limits each IP to 60 requests a minute; wait a minute |
