# SentinelAI

Helps the helpdesk of a bank or mobile money provider answer one question: "Is this SMS really from you?" Built by Group 8 for YSSE Innovation 1.0, Problem 06.

1. A customer brings a suspicious message in Bangla, Banglish or English. The helpdesk pastes it and gets a verdict, the reasons and what to tell the customer.
2. Matching complaints are grouped, so the fraud team sees one scam and not many separate messages.
3. The fraud team confirms once. The next customer with nearly the same message is warned, even if the link has changed.

Anyone can also check a message of their own on the same page. No institution uses SentinelAI yet.

| Page | What it does |
| --- | --- |
| `/` | Quick check, introduction and how it works |
| `/analyze` | Paste a customer's message, get a verdict, what to tell them and the reasons |
| `/attack-lab` | Edit a scam the way an attacker would and compare the scores |
| `/performance` | Measured test results and limits |
| `/admin` | For the fraud team: groups of matching scams, review queue, decisions and trends (administrator login) |
| `/register`, `/login`, `/history` | Optional accounts: keep, read and delete your own checks |
| `/safety-guide`, `/help-support`, `/privacy` | Common scams, help and how data is handled |

An optional assistant (Google Gemini) answers general online safety questions for adults who agree to it. It never gives a verdict on a message.

On Android, open the site in Chrome and install it. SentinelAI then appears in the Share menu, so a message can be checked without copying it. iPhone does not offer this to websites, so paste the message there.

## Run locally

You need Node 24 and Python 3.14.

```bash
npm ci
cp .env.example .env.local
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt && cp .env.example .env
```

Fill in `backend/.env`. Put the same random value in `PROXY_KEY` there and `BACKEND_PROXY_KEY` in `.env.local`. Then run each in its own terminal, from the repository root:

```bash
backend/.venv/bin/uvicorn app.main:app --app-dir backend --port 8000
```

```bash
npm run dev
```

Open `http://localhost:3000`. The trained models are in the repository, so no training is needed.

## How it fits together

```text
Browser -> Next.js (src/app/api) -> FastAPI (backend/app) -> models, rules, threat list
                                          |
                                          +-> SQLite or PostgreSQL (masked text only)
```

- [backend/README.md](backend/README.md): API, scoring formula, security, limits
- [docs/API_CONTRACT.md](docs/API_CONTRACT.md): every address the frontend can call
- [docs/BACKEND.md](docs/BACKEND.md): accounts, private history, assistant, database changes, tests
- [docs/DEMO.md](docs/DEMO.md): the presentation story, step by step
- [docs/TRAINING.md](docs/TRAINING.md): datasets, training, results, retraining

## Stack

Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Zod, Recharts, next-themes and Lucide on the frontend. FastAPI, SQLAlchemy, scikit-learn and LightGBM on the backend.

Interface code is under `src/`: reusable parts in `src/components/ui`, one folder per page beside it, wording in `src/constants`, API types in `src/schemas/api.ts`.

## Collaboration

Use one focused branch per change. Pull before starting, keep commits focused, and open a pull request into `main`. GitHub Actions runs lint, types, build, tests on SQLite and PostgreSQL, the Docker image and one full path through the real models.

## Deploy

Live site: https://sentinelai-bd.onrender.com

![Deploy](https://github.com/reazulzishan/Gr.8-YSSE-Innovation_1.0/actions/workflows/deploy.yml/badge.svg?branch=main)

Every push to `main` starts `.github/workflows/deploy.yml`:

1. It runs all backend and frontend checks. If one fails, the live site stays as it is.
2. It sends the commit to the private repository `reazulzishan/sentinelai-live`, which Render builds from (`Dockerfile`, `render.yaml`).
3. It waits until the live site runs that commit, then tests the live pages and two messages.

The container holds Next.js and the API. Only Next.js is public. Data is in PostgreSQL. To use Supabase, set `DATABASE_URL` in Render to the project's connection string. Row level security is turned on for every table at startup, so the public Supabase key cannot read them.

The admin password is `ADMIN_PASSWORD` on the service's Environment page in Render. Changing it there changes the login at the next restart.

Limits of the free plan: the site sleeps after 15 minutes without visitors and the next visit takes a minute or more, and the free database expires 30 days after it was created.

To run it elsewhere, use `docker compose up` for the API with PostgreSQL, or build the root `Dockerfile` and set the variables in `backend/.env.example`.

## Disclosure

- **Data and licences** (read from the dataset pages on 25 December 2026, links in `docs/TRAINING.md`):
  - Training: Bangalabarta (**CC BY-NC-SA 4.0: no commercial use, share alike**), BTTC (CC BY 4.0), SMS Phishing Dataset (CC BY 4.0), PhiUSIIL (CC BY 4.0).
  - Tests only: Financial scams detection (CC BY 4.0), Labeled Bangla SMS Spam and Ham (CC BY 4.0), BnSentMix (MIT).
  - Threat list: OpenPhish feed, under its own terms.
  - Before any commercial use: get permission from the owners of Bangalabarta, or retrain without it.
- **Synthetic data:** 165 written training examples in `backend/ml/synthetic.py`, never used in a reported test.
- **AI assistance:** Claude Code helped with planning, code, tests and documentation. The assistant on the site uses Google Gemini.
- Nothing on screen is simulated. The example buttons only fill the text box.
