# Accounts, private history and assistant

How they work, how to set them up and how to test them. Requests and responses are in [API_CONTRACT.md](API_CONTRACT.md). Local setup is in the [main README](../README.md).

## Accounts and privacy

- An account is optional. Guests can check messages, read explanations and send reports as before.
- Ordinary users and administrators are in separate tables (`accounts`, `users`) with separate cookies (`sentinel_account`, `sentinel_session`). Registration has no role field, and extra fields are ignored.
- Passwords are stored as Argon2 hashes. At most two hashes are calculated at once, because each needs 64 MB for a moment.
- A sign-in makes a new random cookie value and deletes the browser's old session. The database holds only its SHA-256. Sign-out deletes the session on the server. A session ends after 7 days.
- The cookie is HTTP-only and same-site strict, and `Secure` when `COOKIE_SECURE=true`.
- The Next.js proxy forwards only these two cookies and the listed addresses. It refuses changes started by another website (`403 CROSS_SITE`).
- A result enters a user's history only when they press save. The record is a copy of the masked result. The administrator pages and statistics do not read this table.
- Someone else's record and a missing record give the same `404`.
- History is deleted 30 days after the check. The history addresses never return older records, even before the daily clean-up.
- The email address is stored as written, in lower case. It is used only for signing in.

## Database

`create_tables()` runs at every start. It adds missing tables and changes nothing else. This release adds three tables and alters none:

| Table | Main columns | Rules |
| --- | --- | --- |
| `accounts` | `email`, `password_hash` | Unique `email` |
| `account_sessions` | `id` (hash of the cookie), `account_id`, `expires_at` | Deleted with the account |
| `saved_checks` | `account_id`, `analysis_id`, masked result | Unique (`account_id`, `analysis_id`). Deleted with the account |

`saved_checks.analysis_id` is not a foreign key on purpose: deleting the anonymous analysis must not delete the user's copy.

**Upgrade:** deploy the new version. No manual step. On PostgreSQL, row level security is turned on for the new tables too.

**Rollback:** deploy the old version. It ignores the new tables, so nothing needs to be dropped. To remove them for good, take a backup first, then run this. It deletes every account and saved check:

```sql
drop table saved_checks;
drop table account_sessions;
drop table accounts;
```

`test_upgrade_and_rollback_keep_existing_data` runs both directions on SQLite and PostgreSQL and compares the old tables. A later change to an existing column will need a real migration tool.

## Assistant

It uses the official Gemini API from the server. Without a key it is off, `/api/assistant/status` says so, and nothing else changes.

| Variable | Default | Meaning |
| --- | --- | --- |
| `GEMINI_API_KEY` | empty | Create it in Google AI Studio. Server only. Never commit it |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | A Gemini 3 or newer model. Older ones refuse the thinking setting |
| `GEMINI_DAILY_LIMIT` | `500` | Most calls in one day for the whole site |

On Render: open the service, then Environment, add `GEMINI_API_KEY` and save.

What is sent: the question and up to 6 earlier turns after masking, and for a linked result only its verdict, score, scam type and reason codes. Phone numbers, codes, card and account numbers, emails and passwords written as "password is ..." are replaced. Links are written so that they cannot be opened. **Names, addresses and secrets written in other ways are not recognised**, which is why the page must ask for consent first. Private history is never sent.

What protects it:

- The visitor's text goes in as JSON data, apart from the instructions. The earlier conversation is also treated as data, because the browser could change it.
- The assistant has no tools, database access or key in its text, so a successful trick can only change its own wording.
- The answer must fit a fixed shape. Links in it are disabled and long numbers removed. A refusal shows a fixed text.
- 10 questions a minute for each visitor, 4 at once, a daily limit, a 20 second timeout and no retries.
- Questions, answers and the key never reach the log.

Google's terms matter here (read on 25 December 2026): on the free tier Google may use the text to improve its products and people may read it, private information must not be sent, and users must be 18 or older. With a billing account the text is not used for that. Read [the terms](https://ai.google.dev/gemini-api/terms) before real use.

## Tests

From `backend/`:

```bash
.venv/bin/python -m pytest -q
```

With PostgreSQL, use an empty database:

```bash
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/empty_db .venv/bin/python -m pytest -q
```

From the repository root:

```bash
npm run lint && npm run typecheck && npm run build && npm run test:proxy && npm run test:proxy:integration
```

One user's whole path against a running site:

```bash
scripts/account.smoke.sh http://localhost:3000
```

GitHub Actions runs the backend tests on both databases, builds both Docker images, runs the smoke test through Next.js, and then sends 1,500 requests, 60 of them registrations, to the live image with 512 MB of memory.

## Known limits

- No email check and no password reset. Anyone can register an address they do not own, and a forgotten password cannot be recovered.
- Registration tells whether an email already has an account. Without email messages this cannot be hidden. The limit of 5 attempts a minute slows down guessing.
- Users cannot delete the whole account themselves yet, only their records.
- Request limits and the assistant's daily count are kept in memory. They restart with the server and work with one worker only. Someone with many addresses can get around the per-visitor limit.
- An administrator's sign-out clears the cookie in that browser only. A copied administrator cookie works until 8 hours after its last use. Changing `SESSION_SECRET` ends all of them.
- The tests use a local stand-in for Google. Answer quality and resistance to tricks have not been measured with a real key.
