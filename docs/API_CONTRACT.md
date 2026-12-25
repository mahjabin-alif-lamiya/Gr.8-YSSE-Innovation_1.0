# API contract

For the frontend. Call every address below from the browser as `/api/...` on the same site. Next.js forwards it to the FastAPI service as `/api/v1/...`. The browser never calls FastAPI directly.

## Common rules

- Bodies are JSON. Send `Content-Type: application/json`.
- Cookies are set and read by the server. They are HTTP-only, so JavaScript cannot see them. Same-origin `fetch` sends them without any setting.
- Every error has one shape: `{"error": {"code": "...", "message": "..."}}`. Translate by `code`. `message` is short English text.
- Times are UTC without a suffix, for example `2026-12-25T04:10:00`.
- Requests that change something are refused with `403 CROSS_SITE` when another website sends them.

Errors any address can return: `422 INVALID_INPUT`, `429 RATE_LIMITED` (with `Retry-After` in seconds), `413 TOO_LARGE`, `403 CROSS_SITE`, `503 DATABASE_UNAVAILABLE`, `502 BACKEND_DOWN`, `500 ERROR`.

## Two kinds of sign-in

| | Ordinary user | Administrator |
| --- | --- | --- |
| Addresses | `/api/account/*` | `/api/auth/*` (unchanged) |
| Cookie | `sentinel_account` | `sentinel_session` |
| Lasts | 7 days from sign-in | 8 hours after the last request |
| Stored in | `accounts` table | `users` table |

`/api/auth/login` and `/api/auth/me` already mean "administrator" to the `/admin` page. That is why ordinary users have their own addresses. An account can never become an administrator: the two are different tables and different cookies. Someone can be signed in as both at once.

**Guests need no account.** `POST /api/analyze` and `POST /api/reports` work as before, signed in or not.

## Ordinary user account

### POST /api/account/register

Access: public. Limit: 5 a minute for each visitor. Signs the new user in.

Request:

```json
{"email": "rahima@example.com", "password": "a long pass phrase"}
```

- `email`: up to 255 characters. Spaces around it and capital letters are ignored.
- `password`: 8 to 128 characters. Very common passwords, digits only, and the email itself are refused.

Response `201`, and sets the `sentinel_account` cookie:

```json
{"email": "rahima@example.com", "created_at": "2026-12-25T04:10:00"}
```

Errors: `409 EMAIL_TAKEN`, `422 WEAK_PASSWORD`, `422 INVALID_INPUT`.

There is no email check and no password reset. Tell the user that a lost password cannot be recovered.

### POST /api/account/login

Access: public. Limit: 5 a minute for each visitor. Same request and response body as register, with status `200`. Each sign-in gets a new cookie value, and the old session in that browser ends.

Errors: `401 WRONG_LOGIN`. It is the same for an unknown email and a wrong password.

### POST /api/account/logout

Access: public. No body. Response `204`. The session is deleted on the server, so a copied cookie stops working too.

### GET /api/account/me

Response `200`: `{"email": "...", "created_at": "..."}`. Error: `401 LOGIN_REQUIRED` for a guest or an expired session. Use this to decide what to show.

## Private history

Access: signed-in user. All of these return `401 LOGIN_REQUIRED` otherwise.

Nothing is saved to an account by itself. The user presses "save", and the page sends the `id` that `POST /api/analyze` returned. The history holds a separate copy of the masked result. The administrator pages, the statistics and the assistant never read it.

Records disappear 30 days after the check, like every other analysis.

### POST /api/history

Limit: 30 a minute. Request: `{"analysis_id": "<id from /api/analyze>"}`

Response `201` for a new record, `200` with the same record if this user already saved this result. The body is a full record, as in `GET /api/history/{id}`.

Errors: `404 NOT_FOUND` when the analysis does not exist or has expired. A result with `saved: false` has no `id` and cannot be saved, so hide the button.

### GET /api/history?limit=20&offset=0

`limit` 1 to 100, `offset` from 0. Newest first.

```json
{
  "total": 1,
  "items": [
    {
      "id": "0b0f5a5e3c5d4f0f9a7d2f6f4f1f2a3b",
      "created_at": "2026-12-25T04:10:00",
      "input_type": "message",
      "masked_text": "Your bKash account will be blocked. Send your PIN now",
      "score": 97,
      "verdict": "high_risk",
      "scam_type": "account_block"
    }
  ]
}
```

`masked_text` is cut to 200 characters in the list.

### GET /api/history/{id}

The list fields with the full `masked_text`, plus `model_version`, `conflict`, `highlights`, `detectors`, `reasons`, `links`, `advice_code` and `advice_codes`. These have the same shape as in the `/api/analyze` response, so the same component can show both.

Error: `404 NOT_FOUND`. It is the same for a record that belongs to someone else, so nobody can test which ids exist.

### DELETE /api/history/{id}

Response `204`. Error: `404 NOT_FOUND`. Only the private copy is deleted. The anonymous analysis stays until its 30 days are over.

## Assistant

A chat about online safety. It does not score anything and cannot change a score. If it is not available, the rest of the product works as before.

### GET /api/assistant/status

Access: public. Response `200`: `{"available": true}`. Hide or disable the chat button when it is `false`.

### POST /api/assistant/chat

Access: public. Limit: 10 a minute for each visitor, and a daily limit for the whole site.

```json
{
  "message": "Why did this message get a red warning?",
  "language": "en",
  "consent": true,
  "analysis_id": "<optional id from /api/analyze>",
  "history": [
    {"role": "user", "text": "What is phishing?"},
    {"role": "assistant", "text": "A fake message that tries to steal your details."}
  ]
}
```

- `message`: 1 to 1,000 characters.
- `language`: `"bn"` or `"en"`.
- `consent`: must be `true`. Ask first, once per visit. Suggested text: "Your question is sent to Google Gemini. Phone numbers, codes and emails are hidden first, but do not write names, passwords or other private details. For adults 18 and over." / "আপনার প্রশ্ন Google Gemini-তে পাঠানো হবে। ফোন নম্বর, কোড ও ইমেইল আগে ঢেকে দেওয়া হয়, তবু নাম, পাসওয়ার্ড বা ব্যক্তিগত তথ্য লিখবেন না। শুধু ১৮ বছর বা তার বেশি বয়সীদের জন্য।"
- `history`: optional, at most the last 6 turns, each up to 2,000 characters. The server stores no chat.
- `analysis_id`: optional. Only the verdict, score, scam type and reason codes of that result are sent to Gemini. The message text is not.

Response `200`:

```json
{"reply": "It asked for your PIN and rushed you. ...", "refused": false}
```

- Show `reply` as plain text, never as HTML. Links in it are written so that they cannot be clicked.
- `refused: true` means the question was outside online safety. `reply` then holds a short fixed text in the chosen language.
- Always show a line such as "AI answer, not a security verdict".

Errors:

| Status and code | Meaning |
| --- | --- |
| `422 CONSENT_REQUIRED` | `consent` was not `true`. Nothing was sent |
| `404 NOT_FOUND` | The `analysis_id` does not exist or has expired |
| `503 ASSISTANT_UNAVAILABLE` | No API key is set on the server |
| `503 ASSISTANT_BUSY` | Google's quota or our daily limit is used up, or too many chats at once |
| `504 ASSISTANT_TIMEOUT` | Google did not answer in time |
| `502 ASSISTANT_FAILED` | Google returned an error or an answer we could not use |

## Addresses that already existed

Nothing was removed or renamed.

| Address | Access | Notes |
| --- | --- | --- |
| `POST /api/analyze` | Public, 60 a minute | `{"text": "...", "save": true}`. Response unchanged |
| `POST /api/reports` | Public, 10 a minute | `{"analysis_id", "reason", "comment"}`. `reason`: `scam`, `false_alarm`, `missed_scam` or `other` |
| `GET /api/metrics` | Public | Saved evaluation results |
| `GET /api/health` | Public | Database and detector status |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Administrator | Unchanged |
| `GET /api/alerts?status=open&limit=50&offset=0` | Administrator | **New field** `reports`: `[{"reason", "comment", "created_at"}]`, the newest 20 first. The comment is masked |
| `PATCH /api/alerts/{id}` | Administrator | Returns the case, with `reports` |
| `GET /api/campaigns`, `POST /api/campaigns/resolve`, `GET /api/stats` | Administrator | Unchanged |
