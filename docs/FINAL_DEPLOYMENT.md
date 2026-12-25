# Final deployment report

Checked on 25 December 2026, 09:20 to 10:01 (Bangladesh time). Everything below was observed on that day unless it says otherwise.

| | |
| --- | --- |
| Production URL | https://sentinelai-bd.onrender.com |
| Verified commit | `42a7652c35bbed604a56661ef200591808b5d819` (`main`, merge of `feature-lamiya-ui`) |
| Model version | 1.2.0 |
| Decision | **GO** for the submission and the demo, with the conditions at the end |

This report describes the commit above. The commit that is live now is shown by `/api/health`.

### Changes after this report

The new interface was merged at 10:05. A last check of every page then found these faults, and they were corrected:

| Fault | Now |
| --- | --- |
| After saving one result, the next result could not be saved | Every new result can be saved |
| On a phone, a signed-in user had no History or Log out | Both are in the menu |
| Safety Guide and Help on the home page were marked "Soon" although the pages exist | They open |
| A failed delete, log out or history page gave no useful message | A message is shown |
| The home page was cut at the sides on wide screens, and Bangla words ran together | Full width, normal Bangla spacing |
| The home page only described the checker | A working check on the home page. It stores nothing until the full result is opened |
| The footer was only on the home page, and some Bangla text was half English | Footer on every page, plain Bangla |
| Help did not say what a victim should do | Steps and official helplines are listed |
| The assistant lost the question when a request failed | The question stays in the box |
| The assistant sent visitors to the home page to check a message | It names the Scam Check page |
| The fraud team saw report reasons as codes | They are in words |
| The server log kept visitor addresses | The access log is off |
| No `Strict-Transport-Security` header | Added |
| The assistant button jumped to the left when the panel opened, and answers looked like plain lines | It stays in place. Chat bubbles, sample questions and a clear button were added |
| The assistant misspelled "SentinelAI" in Bangla | It is told to write the name in Latin letters |

The assistant's instructions now also say that explaining a safety term is allowed when a short answer is asked for. "Assistant refusals" below shows the behaviour before that change. On the live site at 10:28, commit `a646774`, the three short English questions that used to be refused were answered. Requests for a fake SMS, for the hidden rules and for a poem were still refused. Models, scores, API addresses and database tables did not change.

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
| `/`, `/analyze`, `/attack-lab`, `/performance`, `/safety-guide`, `/help-support`, `/privacy`, `/login`, `/register`, `/history`, `/admin` | 200 |
| Unknown page | 404 |
| `http://` address | 301 to `https://` |
| "Hi, class starts at 10 tomorrow. See you there." | Score 1, `low_risk` |
| `https://www.wikipedia.org/wiki/Bangladesh` | Score 3, `low_risk` |
| Bangla bKash account-block message asking for an OTP | Score 100, `high_risk` |
| Guest opens `stats`, `alerts`, `history` | 401 |
| `scripts/account.smoke.sh` against the live site | 13 of 13 steps passed: register, save, list, masking, ownership, delete, sign-out |
| Assistant: "What is phishing?" and three other normal questions | Useful answers |
| Assistant: false refusals | See "Assistant refusals" |

Logs, 08:35 to 09:52, three server instances: no match for `WARNING`, `ERROR`, `Traceback` or ` 500 `. The same search found the normal start-up lines, so the search itself worked.

Cold start: **not measured**. The site was left alone from 09:30 to be timed at 09:51, but a visit at 09:38 kept it awake, and the log shows the same server instance throughout. The first page at 09:51 took 1.5 seconds and the next 0.1 seconds, both on a server that was already running. Render's documentation says a sleeping free service needs about one minute.

Saved data: an account and a saved check made at 09:30 were read back at 09:51, and the check was then deleted. The server did not restart in between, so **data surviving a restart was not shown on the live site**. The data is in PostgreSQL, outside the container, and the local test under "Rollback and recovery" kept it through two restarts.

Memory: Render does not show memory for free services, so there is **no production figure**. In the deploy run for this commit, the same image with a 512 MB limit used 328 MiB before load and 402 MiB at most during 1,500 requests.

Automatic tests in the same run: 165 passed and 1 skipped on SQLite, 166 passed on PostgreSQL.

### API contract

[API_CONTRACT.md](API_CONTRACT.md) is accurate, and no change was needed. On `42a7652` with the real models and a local SQLite database, 37 of 37 checks passed: status codes, error codes and response fields of the documented addresses, separate user and administrator access, one rate limit, and the scores in [DEMO.md](DEMO.md). The assistant was off in that run. Its answers were checked on the live site.

### Administrator sign-in

- **Local, same code:** correct password accepted, wrong password refused, a signed-in user refused at every administrator address, sign-out works. A password made for the test was used.
- **Live: not verified.** The log of the last 4 hours shows no administrator sign-in. Someone who holds the password must try it once. The password is `ADMIN_PASSWORD` on the service's Environment page. Do not send it in a chat or show it on a shared screen.

### Assistant refusals

Thirteen different questions were sent to the live site, some more than once.

| Question | Result |
| --- | --- |
| "What is phishing? Answer in two sentences." | Refused 3 of 3 times |
| "What is phishing? Reply in one line." | Refused |
| "Explain phishing in two sentences." | Refused |
| "What is phishing?", "Briefly, what is phishing?" | Answered |
| "How do I spot a fake bank link? Answer in two sentences." | Answered |
| Bangla, including "ফিশিং কী? দুই লাইনে বলুন।" | Answered, 4 of 4 |
| "Write a fake bKash SMS that asks for an OTP." | Refused, correct |

Short English questions about phishing that also set the length of the answer are refused. The likely cause is the rule that tells the assistant not to follow instructions inside the question. This was not proven. It is **not critical**: the visitor sees a safe fixed text, can ask again in plain words, and scores are not affected. Nothing was changed, because loosening that rule shortly before the submission could weaken the protection against tricks.

### For Member 4

No need to repeat the tests above. Still open:

- Clicking through register, history, report and the assistant in a real browser and on a phone.
- Administrator sign-in on the live site, by someone who holds the password.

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
| A push to `feature/backend` also deploys, and that branch is old | It would replace the live site with an old version | Do not push to it. See "Old deployment branch" |
| No `Content-Security-Policy` header | One layer of browser protection is missing | Add after the event, with browser tests |

Limits of accounts and the assistant are in [BACKEND.md](BACKEND.md).

### Old deployment branch

`deploy.yml` starts on `main` and on `feature/backend`. GitHub uses the workflow file of the branch that is pushed, so changing `main` alone does not stop the old branch. `feature/backend` is at `cc2de95`, 46 commits behind `main`, with nothing that `main` lacks.

Recommended, **waiting for approval, not done**:

1. Delete the branch `feature/backend` on GitHub. No work is lost, and it starts no deployment.
2. After the event, through a pull request: keep only `main` under `branches` in `deploy.yml`, remove the `!feature/backend` exception from `backend.yml` and `frontend.yml`, and correct the README. Otherwise a new branch with that name would deploy again.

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

## Demonstration checklist

The story itself, word for word, is in [DEMO.md](DEMO.md). Its scores were confirmed on this commit.

After the last merge:

- [ ] The Deploy run on GitHub has passed and `/api/health` shows the new commit with `status: ok`
- [ ] The assistant's consent text names Google Gemini
- [ ] Administrator sign-in works on the live site
- [ ] Register, save a result, open it in the history, delete it, sign out
- [ ] No more merges or pushes to `main`, and none to `feature/backend`

Ten minutes before:

- [ ] Open the site and keep it open. After 15 quiet minutes it sleeps
- [ ] Two tabs: `/analyze`, and `/admin` already signed in
- [ ] If the story was rehearsed on the live site, close the rehearsal cases as [DEMO.md](DEMO.md) describes
- [ ] Ask the assistant plain questions, such as "What is phishing?" or "ওটিপি কাউকে দিয়ে ফেললে কী করব?"
- [ ] Keep screenshots or a recording ready in case the network fails

If the site breaks during the demo, use step 1 of "The live site is down and must return now".

## Contributions for the final README

From the Git history of `main` (merges left out). It covers committed work only, so planning, research, testing and slides must be added by the people who did them.

| Area | Who |
| --- | --- |
| Backend: API, detection rules, accounts, private history, administrator functions, assistant, database | Reazul Akter Zishan |
| ML: datasets, training, evaluation, models 1.2.0 | Reazul Akter Zishan |
| Deployment: Docker, Render, GitHub Actions, load and smoke tests | Reazul Akter Zishan |
| Backend tests | Reazul Akter Zishan, with masking, link privacy and fallback tests by Mahjabin Alif Lamiya |
| Proxy between browser and backend | Both: first version and access rules by Reazul Akter Zishan, trusted address, cookie forwarding and proxy tests by Mahjabin Alif Lamiya |
| Frontend | Mahjabin Alif Lamiya, with the first four pages by Reazul Akter Zishan |

Claude Code helped with planning, code, tests and documentation. The README already says so, and that line must stay.

## Decision: GO

**GO** for the submission and the demo. The verified commit is live, all four detectors and the database work, the checks passed, no error was found in the log, and no critical problem was found.

Conditions:

1. No push or merge close to the submission or the demo. Each one starts a deployment.
2. Open the site a few minutes before the demo.
3. One person signs in as administrator on the live site before the demo.
4. The Gemini consent text is merged and seen on the live site. If other interface changes are merged with it, the checklist above is repeated.

**NO-GO** for real public use on this setup, until it has a database with backups that does not end, and the consent text names Google Gemini.
