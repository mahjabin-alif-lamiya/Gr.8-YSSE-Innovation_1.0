# SentinelAI backend

FastAPI service that scores a message or link, explains the score and keeps a review queue. Every score comes from a trained model, a named rule or a threat list. Without models the API returns an error instead of a verdict.

## Set up

Run from `backend/`:

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m ipykernel install --sys-prefix --name sentinelai --display-name SentinelAI
cp .env.example .env
```

Fill in `.env`, train the models ([docs/TRAINING.md](../docs/TRAINING.md)), then:

```bash
.venv/bin/uvicorn app.main:app --port 8000
.venv/bin/python -m pytest -q
```

API reference with all fields: `http://localhost:8000/docs`.

## Endpoints

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `POST /api/v1/analyze` | Public, 60 a minute | `{"text": "..."}` to a scored, explained result |
| `POST /api/v1/reports` | Public, 10 a minute | Report a scam or a wrong result |
| `GET /api/v1/metrics` | Public | Saved evaluation results |
| `GET /health` | Public | Database and detector status |
| `POST /api/v1/auth/login`, `/logout`, `GET /auth/me` | Login: 5 a minute | Administrator session |
| `POST /api/v1/account/register`, `/login`, `/logout`, `GET /account/me` | Register and login: 5 a minute | Optional user account |
| `GET`, `POST /api/v1/history`, `GET`, `DELETE /history/{id}` | Signed-in user | Own saved checks |
| `GET /api/v1/assistant/status`, `POST /assistant/chat` | Public, 10 a minute | Safety assistant, needs `GEMINI_API_KEY` |
| `GET /api/v1/alerts` | Admin | Cases with their reports, conflicts first |
| `PATCH /api/v1/alerts/{id}` | Admin | Record a decision and note |
| `GET /api/v1/campaigns` | Admin | Open cases grouped by shared link or near-identical text |
| `POST /api/v1/campaigns/resolve` | Admin | One decision for a whole group |
| `GET /api/v1/stats` | Admin | Counts by day, type and verdict |

The full contract is in [docs/API_CONTRACT.md](../docs/API_CONTRACT.md), and accounts, history and the assistant are explained in [docs/BACKEND.md](../docs/BACKEND.md).

Every error has the shape `{"error": {"code": "...", "message": "..."}}`.

## For the frontend

- Call the API from the Next.js server only, never from the browser. There is no CORS setting. Pass the `sentinel_session` and `sentinel_account` cookies through, and send the visitor's IP in `X-Forwarded-For` together with `X-Proxy-Key`. `src/app/api/[...path]/route.ts` does this.
- Translate `advice_codes` and reason `code` into Bangla and English. Show `detail` as plain text, except `LINK_FEATURE` (a feature name) and `SIMILAR_TO_KNOWN_SCAM` (a scam type), which are codes too.
- `highlights` are positions in `masked_text`, counted in Unicode code points. In JavaScript use `Array.from(masked_text)`, because emoji take two units in a normal string.
- Show `links[].display` as text, never as a clickable link.
- A detector can be `unavailable` or `error`. Show it as missing, not as safe.
- When `saved` is false there is no `id`, so hide the report button and say "not saved".

## How the score is made

1. Normalise the text, extract links, mask phone numbers, OTPs, cards, accounts and emails.
2. Message risk = noisy-OR of the text model, the message rules (strong 0.6, medium 0.3, weak 0.1) and a similarity match (0.3). A message that only warns against sharing a code is multiplied by 0.6.
3. Link risk = noisy-OR of the link model and link rules, for the riskiest link. A listed official domain gets 0.02. The link model does not judge short links or Google Sites, Docs, Drive and Forms pages, because the address does not show who made them. On a free host such as `pages.dev` it judges the site's own name.
4. `risk = max(message, link)`. If both are 0.5 or more, add `0.5 * (1 - risk) * min(message, link)`. A known bad link is at least 0.95.
5. Below 40 is low risk, 40-69 suspicious, 70 and above high risk.
6. **Needs review** when one detector is at 0.70 or more while the text model or an official domain is at 0.30 or less, when an unusual message with a link, contact or request scores below 40, when a short link comes alone, or when only the wording looks risky and the message has no link, contact or request. Silent rules and a low link-model score are not votes for "safe".

The weights in steps 2 and 3 are hand-set, not learned, because no dataset labels a message and its link together.

Each model is shifted so that 0.40, the "suspicious" line, is the validation threshold that keeps its false alarms at 2% or less. The score ranks risk. It is not the percentage chance that a message is a scam.

## Learning from decisions

- **Scam** adds the riskiest link's host to the threat list at once, for 30 days. Shared hosts such as `t.me`, short links and official domains are never added.
- A new message whose words match a confirmed scam by 80% or more is high risk at once, even when the link is new. The newest decision on a matching text wins. Texts under five words and messages with only official links are never matched, and a message without a link is never matched to one with a link.
- Open cases that share a link, or 60% of their words, are shown to the administrator as one group. The count is the number of checks, not of people.
- **Genuine** takes the host off the list, and the feed cannot bring it back for 30 days.
- Decisions reach the text model only through `python -m ml.pipeline --replace-text --with-reviews`, then a comparison on unseen data. See `docs/TRAINING.md`.
- Set `FEED_URL` to refresh the OpenPhish feed every 12 hours, or run `python -m app.feed` once.

## Security

- Submitted links are never opened or resolved.
- Only masked text is stored, for 30 days. Error messages never repeat the input.
- Masking works by pattern. Names and addresses are not removed.
- Passwords use Argon2. The session cookie is HTTP-only and same-site strict.
- Model files are checked against `manifest.json` before loading.
- User reports open a case. Only an administrator's decision can change later scores.

## Limits

- Rate limits are held in memory, so run one worker.
- Old messages are deleted on the first analysis of each day.
- The official domain list in `app/rules.py` was written by hand. Confirm each entry before relying on it.
- Missing tables are created at startup. Changing a column later needs a migration.
- Voice calls, files and images are not analysed.
