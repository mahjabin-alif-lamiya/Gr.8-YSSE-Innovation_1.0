# SentinelAI

Checks a suspicious message or link in Bangla, Banglish or English, explains the result and sends unclear cases to a person. Built by Group 8 for YSSE Innovation 1.0, Problem 06.

| Page | What it does |
| --- | --- |
| `/` | Paste a message, get a verdict, advice and the reasons |
| `/attack-lab` | Edit a scam the way an attacker would and compare the scores |
| `/performance` | Measured test results and limits |
| `/admin` | Review queue, decisions and trends (login) |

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
- [docs/TRAINING.md](docs/TRAINING.md): datasets, training, results, retraining

## Stack

Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Zod, Recharts, next-themes and Lucide on the frontend. FastAPI, SQLAlchemy, scikit-learn and LightGBM on the backend.

Interface code is under `src/`: reusable parts in `src/components/ui`, one folder per page beside it, wording in `src/constants`, API types in `src/schemas/api.ts`.

## Collaboration

Use focused branches such as `feature/frontend` or `feature/backend`. Pull before starting, keep commits focused, and open a pull request into `main`. GitHub Actions runs lint, types, build, tests on SQLite and PostgreSQL, the Docker image and one full path through the real models.

## Deploy

- **Frontend:** import the repository into Vercel. Set `BACKEND_URL` and `BACKEND_PROXY_KEY`.
- **Backend:** build `backend/Dockerfile`, or run `docker compose up` for the API with PostgreSQL. Set the variables in `backend/.env.example`, with `COOKIE_SECURE=true`.

## Disclosure

- **Data:** Bangalabarta, BTTC, SMS Phishing Dataset, PhiUSIIL, OpenPhish feed. Links are in `docs/TRAINING.md`.
- **Synthetic data:** 165 written training examples in `backend/ml/synthetic.py`, never used in a reported test.
- **AI assistance:** Claude Code helped with planning, code, tests and documentation.
- Nothing on screen is simulated. The example buttons only fill the text box.
