# Upgrade an existing FANPULSE 2.0 deployment in place

Goal: keep the same GitHub repo, the same Render service and the same link, and ship the new version of FANPULSE 2.0.

## Before you start
- Your Render service already has `GROQ_API_KEY`. Keep it. Nothing else is required.
- Optional: add `ADMIN_TOKEN` (a long random value) under Render > Environment to protect the Operations and AI quality pages. Skip it if you want reviewers to see those pages without a token.
- Keep `name: fanpulse` in `render.yaml` unchanged. It is what ties the repo to your existing Render service.

## Step 1. Get your repo on your computer
```
git clone https://github.com/<your-username>/FANPULSE.git
cd FANPULSE
```
(If you already have it cloned, run `git pull` first.)

## Step 2. Replace the old files with the new ones
The old `frontend/src` and `backend/app` must not be mixed with the new ones, because leftover old files can break the build. So delete everything except the hidden `.git` folder, then copy the new project in.

**Mac or Linux**
```
find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R /path/to/unzipped/FANPULSE/. .
```
**Windows (PowerShell)**
```
Get-ChildItem -Force | Where-Object { $_.Name -ne ".git" } | Remove-Item -Recurse -Force
Copy-Item -Path "C:\path\to\unzipped\FANPULSE\*" -Destination . -Recurse -Force
```
Check that the repo root now shows `Dockerfile`, `render.yaml`, `backend`, `frontend`, `docs` and `scripts` (and a hidden `.github` and `.gitignore`).

## Step 3. Test quickly on your laptop (optional but recommended, 5 minutes)
```
cd backend && python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements.txt && python -m pytest -q            # expect 57 passed
```

## Step 4. Push
```
git add -A
git commit -m "FANPULSE 2.0: Catch me up, multilingual Live Lens, AI copilot, new interface"
git push
```

## Step 5. Let Render redeploy (same link)
- Open the Render dashboard, your service. If Auto-Deploy is on, a new deploy starts by itself. If not, click **Manual Deploy > Deploy latest commit**.
- Wait for the status to return to Live (about 4 to 6 minutes). Your link `https://fanpulse-42f6.onrender.com` stays the same.
- If the deploy fails, open the build log, copy the last 30 lines and send them to me.

## Step 6. Check the live app
1. Open the link in a private window. It should open on **Catch me up**, with the **FANPULSE 2.0** name at the top.
2. The **Copilot** button should show a green dot (the Groq key is read).
3. Ask the Copilot "Explain Umpire's Call". With the key set, you should see tool steps and a cited answer.
4. Press Ctrl + K and type "hindi".
5. Open **More > AI quality** and run the evaluations. Open **More > Operations** and look at AI traces.

## Step 7. Check it on your phone
1. Open `https://fanpulse-42f6.onrender.com` on your phone (wait up to a minute if it was asleep).
2. You should see a bottom tab bar and the Catch me up story. Tap the right side of the story to move forward.
3. Tap the sliders icon (top right) and try Hinglish or Hindi. Open Players and tap a star to follow someone.
4. Install it: Chrome on Android, menu > Install app; Safari on iPhone, Share > Add to Home Screen.
5. If you still see the old interface after the deploy, close the tab and reopen it, or clear the site data once (the new version replaces the old offline cache automatically).

## If something goes wrong
- **Build fails at `npm ci`:** make sure `frontend/package-lock.json` was copied.
- **Old interface still showing:** hard refresh the page (Ctrl + Shift + R); free Render instances can take a minute to switch.
- **Copilot dot is grey:** `GROQ_API_KEY` is missing or wrong in Render > Environment.
- **Answers say "rules router used":** the model name may have changed; set `GROQ_MODEL` in Render to a current model from Groq's docs.
- **Want to go back:** in GitHub, open the previous commit and use Revert, or on Render choose the earlier deploy and click Rollback.
