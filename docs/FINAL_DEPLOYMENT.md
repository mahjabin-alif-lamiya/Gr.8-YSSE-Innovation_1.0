# Final deployment report

Checked on 25 December 2026, 09:20 to 09:52 (Bangladesh time). Everything below was observed on that day unless it says otherwise.

| | |
| --- | --- |
| Production URL | https://sentinelai-bd.onrender.com |
| Verified commit | `42a7652c35bbed604a56661ef200591808b5d819` (`main`, merge of `feature-lamiya-ui`) |
| Model version | 1.2.0 |
| Decision | **GO** for the submission and the demo, with the conditions at the end |

Merging this report starts a new deployment, so the live commit id will then differ from the one above. The code is the same.

## Architecture

```text
push to main -> GitHub Actions checks -> private repository sentinelai-live -> Render builds the Dockerfile

Browser -> Cloudflare/Render (HTTPS) -> one container: Next.js (public) -> FastAPI (127.0.0.1 only) -> 4 models
                                                                             |-> PostgreSQL (Render, private network)
                                                                             |-> Google Gemini (only with consent)
                                                                             |-> OpenPhish feed (every 12 hours)
```

A failed check stops the deployment and the live site stays as it is. After a deployment the workflow waits until the live site reports the new commit, then tests four pages, one harmless message, one scam message and the administrator lock.

## Hosting

| Part | Setting |
| --- | --- |
| Web service | Render free plan, Docker, Singapore, 512 MB memory, health check `/api/health` |
| Database | Render free PostgreSQL 16, Singapore, 1 GB, no access from outside Render |
| Source | `render.yaml`, `Dockerfile`, `start.sh`, `.github/workflows/deploy.yml` |

Variables on the service, names only: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLIENT_IP_HEADER`, `COOKIE_SECURE`, `DATABASE_URL`, `FEED_URL`, `GEMINI_API_KEY`, `SESSION_SECRET`. Values are kept in Render and were not opened for this report.

## Production configuration

| Item | Result | How it was checked |
| --- | --- | --- |
| Database connection | OK | `/api/health` reports `database: ok`. A record was saved and read back |
| Session secret | Set | Name is present in Render. The server warns at start when it is missing, and there was no warning |
| Secure cookies | OK | Live user cookie has `HttpOnly`, `Secure`, `SameSite=strict`, 7 days |
| Backend access | OK | The API listens on `127.0.0.1` only (code). `/api/docs`, `/api/openapi.json` and unlisted addresses give 404 on the live site |
| Proxy key | OK by code and tests | `start.sh` makes a new random key at every start. It decides whether the visitor address is trusted |
| Visitor address | OK | The live log shows the tester's real address, not the proxy's |
| Cross-site requests | OK | A sign-in marked as coming from another website gives 403 |
| Rate limits | In the code and tests, **not triggered on the live site** | Per minute and visitor: analyse 60, save 30, report 10, assistant 10, sign-in and register 5 |
| Gemini | Works | Real answers in Bangla and English. No answer without consent (422). Limit of 500 calls a day |
| Gemini 18+ and consent | Works, wording incomplete | The page asks for both. See the limitations |
| Data retention | 30 days, by code and tests | The system is one day old, so no deletion has happened on the live site yet |
| Model integrity | OK | SHA-256 of all four files on `main` equals `manifest.json`. The server refuses to load a file that differs, and all four are loaded |

## Health check

`GET /api/health` at 09:29:

```json
{"status":"ok","database":"ok","detectors":{"text_model":"ok","link_model":"ok","similarity":"ok","anomaly":"ok"},"model_version":"1.2.0","commit":"42a7652c35bbed604a56661ef200591808b5d819"}
```

## Smoke test evidence

Automatic deployment: three merges to `main` on 25 December each went live without manual steps.

| Commit | Deploy run | Live at |
| --- | --- | --- |
| `a4996bf` | 51711102688, passed | 08:45 |
| `8319764` | 51711809100, passed | 08:49 |
| `42a7652` | 51713748025, passed, 6 of 6 jobs | 09:06 |

Live site:

| Test | Result |
| --- | --- |
| `/`, `/attack-lab`, `/performance`, `/admin` | 200 |
| Unknown page | 404 |
| `http://` address | 301 to `https://` |
| "Hi, class starts at 10 tomorrow. See you there." | Score 1, `low_risk` |
| `https://www.wikipedia.org/wiki/Bangladesh` | Score 3, `low_risk` |
| Bangla bKash account-block message asking for an OTP | Score 100, `high_risk` |
| Guest opens `stats`, `alerts`, `history` | 401 |
| `scripts/account.smoke.sh` against the live site | 13 of 13 steps passed: register, save, list, masking, ownership, delete, sign-out |
| Assistant: "What is phishing?" and three other normal questions | Useful answers |
| Assistant: "What is phishing? Answer in two sentences." | Wrongly refused, twice |

Logs, 08:35 to 09:52, three server instances: no match for `WARNING`, `ERROR`, `Traceback` or ` 500 `. The same search found the normal start-up lines, so the search itself worked.

Cold start: **not measured**. The site was left alone from 09:30 to be timed at 09:51, but a visit at 09:38 kept it awake, and the log shows the same server instance throughout. The first page at 09:51 took 1.5 seconds and the next 0.1 seconds, both on a server that was already running. Render's documentation says a sleeping free service needs about one minute.

Saved data: an account and a saved check made at 09:30 were read back at 09:51, and the check was then deleted. The server did not restart in between, so **data surviving a restart was not shown on the live site**. The data is in PostgreSQL, outside the container, and the local test under "Rollback and recovery" kept it through two restarts.

Memory: Render does not show memory for free services, so there is **no production figure**. In the deploy run for this commit, the same image with a 512 MB limit used 328 MiB before load and 402 MiB at most during 1,500 requests.

Automatic tests in the same run: 165 passed and 1 skipped on SQLite, 166 passed on PostgreSQL.

### For Member 4

No need to repeat the tests above. Still open:

- Clicking through register, history, report and the assistant in a real browser and on a phone.
- Administrator sign-in on the live site. It passes in the automatic tests but was not tried live, because it needs the real password.

The tests left a few unused accounts ending in `@example.test` in the live database. They hold no personal data.

## Known limitations

| Limitation | Effect | What to do |
| --- | --- | --- |
| Free database ends on **23 January 2027** | No data access after that. Render deletes it 14 days later | Decide before that date: paid plan or another PostgreSQL |
| No database backups on the free plan | A lost database cannot be restored | Accept for the demo. Needed before real use |
| Sleeps after 15 minutes without visitors | The first visitor waits | Open the site a few minutes before the demo and keep it open |
| 750 free hours a month, shared by all services in the Render workspace | When they run out, every free service stops until the next month | Watch the usage page |
| Render may restart a free service at any time | Short outage. Rate limits and the assistant's daily count start again | Accept for the demo |
| `main` cannot be protected on the current GitHub plan | Anyone with write access can change the live site with one push | Team rule: pull requests only |
| A push to `feature/backend` also deploys, and that branch is old | It would replace the live site with an old version | Do not push to it. Delete the branch after the event, once nobody needs it |
| The assistant's consent text does not name Google Gemini | Visitors see that only on the privacy page | Frontend: use the text in [API_CONTRACT.md](API_CONTRACT.md) |
| The server log contains visitor addresses | Personal data in Render's log. Message text is never logged | Turn off the access log after the event |
| No `Content-Security-Policy` or `Strict-Transport-Security` header | One layer of browser protection is missing | Add after the event, with browser tests |

Limits of accounts and the assistant are in [BACKEND.md](BACKEND.md).

## Rollback and recovery

Not run on the live site, to avoid an outage before the submission. What was verified:

- The current version, then `2e61bb6` (the version before accounts), then the current version again were started on one local SQLite database. All were healthy, the old one analysed a message, and the account and saved record were still there.
- `test_upgrade_and_rollback_keep_existing_data` passes on SQLite and PostgreSQL.
- Reverting each of the last three merges from `main` gives no conflict.
- Render shows a **Rollback** button for `8319764`.

### A check fails in GitHub Actions

The live site is not touched. Fix the branch and merge again.

### The new version is live but broken, and there is time (about 5 minutes)

Undo the merge through a pull request. `main` and the live site stay equal. The full address is used because the name `origin` points to another repository in some team members' copies:

```bash
git fetch https://github.com/reazulzishan/Gr.8-YSSE-Innovation_1.0.git main
git switch -c revert-release FETCH_HEAD
git revert -m 1 <merge commit>
git push https://github.com/reazulzishan/Gr.8-YSSE-Innovation_1.0.git revert-release
```

Open the pull request, merge it, and wait for the Deploy run to pass.

### The live site is down and must return now

1. Render, `sentinelai-bd`, Events, **Rollback** beside the last good deploy. Nothing is rebuilt. Free builds are kept for 7 days.
2. Check `/api/health`.
3. A rollback **turns automatic deployment off** and also uses that deploy's old variables. Undo the bad merge as above, then turn Auto-Deploy on again in the service's Settings. Until then new merges do not go live and their Deploy run fails.

### The database is unavailable or has ended

Checking messages still works, but nothing is saved and accounts do not work. The server tries again every 30 seconds. To replace the database, set `DATABASE_URL` to a new PostgreSQL. The tables and the administrator are created at the next start. Old data does not move by itself.

Never drop tables to roll back. The older version ignores the new ones.

### The assistant fails

Remove `GEMINI_API_KEY` and save. The service restarts with the assistant off, and everything else keeps working.

## Decision: GO

**GO** for the submission and the demo. The verified commit is live, all four detectors and the database work, the checks passed, no error was found in the log, and no critical problem was found.

Conditions:

1. No push or merge close to the submission or the demo. Each one starts a deployment.
2. Open the site a few minutes before the demo.
3. One person signs in as administrator on the live site before the demo.

**NO-GO** for real public use on this setup, until it has a database with backups that does not end, and the consent text names Google Gemini.
