# SentinelAI — Final Production QA, Security Validation & Documentation Report

**QA Date:** 25 December 2026  
**Live Target:** `https://sentinelai-bd.onrender.com` (observed commit: `25cd0ccc9e8fb69e4efbdba4809327de02f48b3c`, Model `1.2.0`)  
**Local `origin/main` Target:** `http://localhost:3011` + `http://127.0.0.1:8011` (branch `main` at `42a7652`, isolated temp SQLite DB, Model `1.2.0`)  
**Evidence status:** These are historical observations from the commits shown above. They are not a verification of current main `77d440e`. The historical automated checks were not independently rerun against `77d440e`; no current deployment status is implied.
**Application Code Changes Made:** **None** (`git diff` clean; all defects are reported prior to fixing per QA rules).  
**Companion Licence Document:** [`docs/DATASET_LICENSES.md`](DATASET_LICENSES.md)

---

## Executive Summary

End-to-end production QA, security validation, responsiveness testing, localization/theme verification, and dataset licence auditing were completed across the live Render deployment (`https://sentinelai-bd.onrender.com`), an isolated local `main` (`42a7652`) instance, in-process backend failure tests, and automated CI test suites.

All test accounts, emails, phone numbers, tokens, passwords and message contents shown here are synthetic QA fixtures unless explicitly stated otherwise. They are not production credentials or confirmed personal records.

### Overall QA Matrix Summary

| QA Domain | Live Production (`25cd0ccc...`) | Local `main` (`42a7652`) & Automated Suite | Notes |
| --- | --- | --- | --- |
| **1. Authentication & Private History** | **PASS** (non-intrusive lifecycle, cleanup verified) | **FAIL** (`BUG-02`, `BUG-04` UI defects on `main`; backend auth/session security **PASS**) | Live production fixed `BUG-04` & mobile drawer; `BUG-02` weak/duplicate registration error translation gap observed on local `main`. |
| **2. Privacy Masking & Access Control** | **PARTIAL FAIL** (`BUG-01`: `SENSITIVE_PATH` leaks digits in URL paths) | **PARTIAL FAIL** (`BUG-01` in `detector_output`; all IDOR/CSRF/Admin/Header/Argon2/SHA-256 controls **PASS**) | `masked_text` & `comment_masked` had 0 leaks; `SENSITIVE_PATH` rule evidence (`rules.py:231`) leaked `/login/01711223344` / `/login/01812345678`. |
| **3. Normal, Edge-Case & Failure Cases** | **PASS** (Bangla/English verdicts, `/attack-lab`, `/performance`, `/safety-guide`, `/help-support`) | **PASS** (all boundary, Unicode emoji, homograph, admin campaign loop, `502`/`503`/`429` failure checks passed) | Live `/` console showed 3x `net::ERR_INSUFFICIENT_RESOURCES` on concurrent RSC prefetches (`OBS-01`). |
| **4. Responsiveness (`375`, `768`, `1440`)** | **PASS** (0 horizontal overflow; mobile auth drawer fixed) | **FAIL** (`BUG-02`: `main` mobile drawer shows `Login` while signed in; 0 overflow) | Tested at `1440x900`, `768x1024`, and `375x812`. |
| **5. Bangla/English & Light/Dark Mode** | **PASS** (4-way mode switches & Bangla `/privacy` verified) | **FAIL** (`BUG-05`: `main` has untranslated header/privacy/CTA items) | Live result was observed at `25cd0ccc...`; it was not independently rerun against current main `77d440e`. |
| **6. Dataset Licence Verification** | **CONDITIONAL PASS** (academic demo compliant; commercial/org blockers identified) | **CONDITIONAL PASS** (no raw datasets committed) | `Bangalabarta` (`CC BY-NC-SA 4.0`) & `OpenPhish` (`feed.txt` personal/academic terms) block commercial use without re-licensing/retraining. |

---

## 0. Bugs & Operational Findings (Reported Before Fixing)

> **Policy:** No application source files were modified during this QA pass. All findings below are documented for triage before applying fixes.

### Evidence and screenshot index

| Files | Scenario / environment | Tested version | Result |
| --- | --- | --- | --- |
| `01-live-home-bn-light-desktop.png`, `02-live-home-en-dark-desktop.png` | Homepage language/theme, live | `25cd0ccc...` | PASS |
| `03-live-analyze-scam-bn-light.png`, `04-live-analyze-legit-en-dark.png` | Scam and legitimate analysis, live | `25cd0ccc...` | `03` records BUG-01; `04` PASS |
| `05-live-attack-lab-desktop.png`, `06-live-performance-desktop.png` | Attack Lab and performance, live | `25cd0ccc...` | PASS |
| `07-live-history-saved-desktop.png`, `08-live-analyze-second-check-save.png`, `09-live-history-detail.png` | Save and history, live | `25cd0ccc...` | PASS |
| `10-live-tablet-768x1024.png`, `11-live-mobile-375x812.png`, `12-live-mobile-drawer-auth.png`, `13-live-bn-privacy-header.png` | Responsive/localized UI, live | `25cd0ccc...` | PASS (historical) |
| `14-local-bug-weak-password-generic-error.png`, `15-local-bug-duplicate-email-generic-error.png` | Registration errors, local | `42a7652` | FAIL / BUG-03 |
| `16-local-idor-blocked.png`, `17-local-admin-dashboard.png`, `18-local-failure-backend-down.png` | IDOR, admin isolation and backend failure, local | `42a7652` | PASS |
| `19-local-main-bug-mobile-drawer.png`, `20-local-main-bug-savestate-stuck.png`, `21-local-main-bug-bn-privacy-header.png` | Local UI regressions | `42a7652` | FAIL / BUG-02, BUG-04, BUG-05 |

The versions above come from the contemporaneous QA record; no screenshot independently embeds a verified commit hash. Any other version association is **unverified**. Screenshot `15` visibly contains the synthetic fixture `alice.qa@example.test`; its password is masked. No confirmed real credential was found in the reviewed screenshots.

### `BUG-01` — `SENSITIVE_PATH` Rule Evidence Leaks Unmasked Digits/Phone Numbers in URL Paths (Privacy Masking Defect)
- **Severity:** Medium (Privacy / PII Exposure)
- **Affects:** **Both** Live Production (`25cd0ccc9e8fb69e4efbdba4809327de02f48b3c`) and `origin/main` (`42a7652`)
- **Code Location:** [`backend/app/rules.py#L230-L231`](../backend/app/rules.py#L230-L231) (`reason("SENSITIVE_PATH", "weak", link.path[:60])`)
- **Reproduction Steps:**
  1. Submit a message containing a URL whose path contains a sensitive keyword (`/login`) and a **synthetic** phone number or token, e.g. `http://example.test/login/<SYNTHETIC_PHONE>` (live) or `http://example.test/login/<SYNTHETIC_TOKEN>` (local).
  2. Inspect `masked_text`, `links[].display`, `reasons[].detail` in UI (`Why this result` / `কেন এই ফল`), and the persisted SQLite `detector_output` column.
- **Expected Result:** Just as `prepare()` masks link paths (`re.sub(r"\d{4,}", "<NUM>", link.raw)`) and `Link.defanged` masks paths in `links[].display`, rule evidence in `reasons[].detail` must not expose raw phone numbers/tokens.
- **Actual Result (**FAIL**):** While `masked_text` properly masked `/login/<NUM>`, the `SENSITIVE_PATH` rule output returned and displayed raw `/login/01711223344` (live) and `/login/01812345678` (local) verbatim in UI reason cards, `/api/analyze` JSON, `/admin` case views, and persisted SQLite `analyses.detector_output` & `saved_checks.detector_output`.
- **Evidence:** [`screenshots/03-live-analyze-scam-bn-light.png`](screenshots/03-live-analyze-scam-bn-light.png) + Temp SQLite audit (`analyses.detector_output` & `saved_checks.detector_output` raw PII leak `'01812345678'`).
- **Recommended Fix:** Apply `re.sub(r"\d{4,}", "<NUM>", link.path[:60])` (or return only the matched sensitive path keyword) inside `check_link()` in `backend/app/rules.py`.

### `BUG-02` — Mobile Header Hides `History` / `Logout` and Mobile Drawer Shows `Login` When Signed In (`< 640px`)
- **Severity:** High (Broken Mobile Session Navigation)
- **Affects:** Local `origin/main` (`42a7652`) — **Verified Fixed on Live Production (`25cd0ccc...`)**
- **Code Location:** [`src/components/layout/site-header.tsx#L183`](../src/components/layout/site-header.tsx#L183) and [`src/components/layout/site-header.tsx#L289`](../src/components/layout/site-header.tsx#L289)
- **Reproduction Steps:** Sign in on `/login` or `/register`, resize viewport to `375x812`, and open the header menu (`Open menu`).
- **Expected Result:** Signed-in mobile users should see `History` and `Logout` inside the navigation drawer (and not `Login`).
- **Actual Result:**
  - On local `main` (`42a7652`) (**FAIL**): `{account ? History+Logout : loginButton()}` is wrapped in `hidden sm:block`, and `<SheetContent>` unconditionally renders `{loginButton(true)}`, leaving no way for mobile users to reach `/history` or log out.
  - On live production (`25cd0ccc...`) (**PASS**): Drawer displays `History` (`/history`) and `Log out`.
- **Evidence:** Local defect [`screenshots/19-local-main-bug-mobile-drawer.png`](screenshots/19-local-main-bug-mobile-drawer.png) vs Live fixed [`screenshots/12-live-mobile-drawer-auth.png`](screenshots/12-live-mobile-drawer-auth.png).

### `BUG-03` — Missing Frontend Error Code Translations Show Generic `"Something went wrong. Try again."`
- **Severity:** Medium (UX / Actionable Auth & Limit Feedback)
- **Affects:** Local `origin/main` (`42a7652`) *(Not probed destructively on live production to avoid error pollution)*
- **Code Location:** [`src/constants/labels.ts#L121-L134`](../src/constants/labels.ts#L121-L134)
- **Reproduction Steps:**
  1. On `/register`, submit the documented **synthetic weak-password fixture** -> backend returns `HTTP 422` (`WEAK_PASSWORD`).
  2. On `/register`, submit the documented **synthetic duplicate-email fixture** -> backend returns `HTTP 409` (`EMAIL_TAKEN`).
- **Expected Result:** UI displays specific, localized Bangla/English guidance explaining why registration was rejected (weak password rules or duplicate email).
- **Actual Result (**FAIL**):** `ERROR` lookup in `src/constants/labels.ts` lacks `WEAK_PASSWORD`, `EMAIL_TAKEN`, `TOO_LARGE`, `CROSS_SITE`, `CONSENT_REQUIRED`, `ASSISTANT_UNAVAILABLE`, `ASSISTANT_BUSY`, `ASSISTANT_TIMEOUT`, `ASSISTANT_FAILED`, and `BAD_RESPONSE`. Both `422 WEAK_PASSWORD` and `409 EMAIL_TAKEN` display `"Something went wrong. Try again."`.
- **Evidence:** [`screenshots/14-local-bug-weak-password-generic-error.png`](screenshots/14-local-bug-weak-password-generic-error.png), [`screenshots/15-local-bug-duplicate-email-generic-error.png`](screenshots/15-local-bug-duplicate-email-generic-error.png).
- **Recommended Fix:** Add Bangla and English entries for all API contract error codes in `src/constants/labels.ts`.

### `BUG-04` — `/analyze` `"Save to history"` Button Stays Stuck Disabled on `"Saved"` Across Subsequent Checks
- **Severity:** Medium (Broken Core History Workflow)
- **Affects:** Local `origin/main` (`42a7652`) — **Verified Fixed on Live Production (`25cd0ccc...`)**
- **Code Location:** [`src/components/analyze/analyze-view.tsx#L27-L37`](../src/components/analyze/analyze-view.tsx#L27-L37)
- **Reproduction Steps:** While signed in on `/analyze`, analyze message #1, click `"Save to history"` (transitions to disabled `"Saved"`), then immediately paste message #2 and click `"Check message"` without reloading the page.
- **Expected Result:** Button resets to enabled `"Save to history"` for the new result ID.
- **Actual Result:**
  - On local `main` (`42a7652`) (**FAIL**): `saveState` is never reset inside `check()`, leaving the button disabled as `"Saved"`.
  - On live production (`25cd0ccc...`) (**PASS**): Button resets cleanly to enabled `"Save to history"`.
- **Evidence:** Local defect [`screenshots/20-local-main-bug-savestate-stuck.png`](screenshots/20-local-main-bug-savestate-stuck.png) vs Live fixed [`screenshots/08-live-analyze-second-check-save.png`](screenshots/08-live-analyze-second-check-save.png).

### `BUG-05` — Incomplete Bangla Localization, Unlabelled Auth Inputs, and Disabled `"Soon"` CTAs on Home
- **Severity:** Low–Medium (Accessibility & Localization)
- **Affects:** Local `origin/main` (`42a7652`) — **Verified Fixed on Live Production (`25cd0ccc...`)**
- **Code Locations:**
  - [`src/components/layout/site-header.tsx#L183`](../src/components/layout/site-header.tsx#L183) (`t("History","History")`, `t("Logout","Logout")`)
  - [`src/app/privacy/page.tsx#L5`](../src/app/privacy/page.tsx#L5) (`title={["Privacy information", "Privacy information"]}`)
  - [`src/app/history/page.tsx#L3`](../src/app/history/page.tsx#L3) (`t("Private history","Private history")`, mixed English in `"আপনার history"`, `"Saved records ৩০ দিন পর মুছে যায়।"`)
  - [`src/app/login/page.tsx`](../src/app/login/page.tsx) & [`src/app/register/page.tsx`](../src/app/register/page.tsx) (`<Input>` without `<label>`, `id`, `name`, `placeholder`, or `aria-label`)
  - [`src/app/page.tsx#L156`](../src/app/page.tsx#L156) & [`src/app/page.tsx#L180`](../src/app/page.tsx#L180) (`soon: true` disabled CTAs even though `/safety-guide` and `/help-support` exist)
- **Actual Result:**
  - On local `main` (`42a7652`) (**FAIL**): Confirmed unlabelled bare `<input>` nodes on `/login` & `/register`, English `"History"`/`"Logout"` and `"Privacy information"` H1 in Bangla mode, and disabled `"Soon"`/`"শীঘ্রই"` home buttons.
  - On live production (`25cd0ccc...`) (**PASS**): Header shows `ইতিহাস`/`লগআউট`, `/privacy` H1 shows `গোপনীয়তা তথ্য`, Home CTAs actively link to `/safety-guide` & `/help-support`, and `/register` has labeled `Email address`, `Password`, and `Confirm password` fields.
- **Evidence:** Local defect [`screenshots/21-local-main-bug-bn-privacy-header.png`](screenshots/21-local-main-bug-bn-privacy-header.png) vs Live fixed [`screenshots/13-live-bn-privacy-header.png`](screenshots/13-live-bn-privacy-header.png).

### `OBS-01` — Branch / Deployment Commit Drift & Live Console Warnings
- **Severity:** Informational / Operational
- **Details:**
  1. `.github/workflows/deploy.yml` triggers production deploys on both `main` and `feature/backend`. Live Render is serving commit `25cd0ccc9e8fb69e4efbdba4809327de02f48b3c`, while `origin/main` is at `42a7652`. Merge the deployed updates into `main` so repository `main` matches production.
  2. Live `/` guest load logged `net::ERR_INSUFFICIENT_RESOURCES` (3 occurrences) on concurrent Next.js RSC prefetches (`/privacy?_rsc=...`, `/attack-lab?_rsc=...`, `/admin?_rsc=...`), an expected guest `401` on `GET /api/account/me`, and 5 lazy-loaded images missing explicit dimensions.

---

## 1. Authentication & Private History Testing

| Test ID | Env | Test Case | Expected Result | Actual Result | Status | Screenshot |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTH-01` | Live | Register dedicated test user `qa.prod.20261225.g8@example.test` on `/register` | `201`, `sentinel_account` cookie set, redirect to `/history` with 0 items | `POST /api/account/register [201]`, redirected to `/history`, showed `"No saved results yet."` | **PASS** | — |
| `AUTH-02` | Live | Verify private history is opt-in (analyze without Save vs click `"Save to history"`) | Saving stores masked check; list and detail view display masked text | Saved check appeared in `/history`; `/history/{id}` displayed masked `<OTP>` and `<PHONE>` | **PASS** | [`07-live-history-saved-desktop.png`](screenshots/07-live-history-saved-desktop.png), [`09-live-history-detail.png`](screenshots/09-live-history-detail.png) |
| `AUTH-03` | Live | Second `/analyze` check immediately after saving #1 (no reload) | Save button resets to enabled `"Save to history"` | Reset to enabled `"Save to history"` on live (`25cd0ccc...`) | **PASS** | [`08-live-analyze-second-check-save.png`](screenshots/08-live-analyze-second-check-save.png) |
| `AUTH-04` | Local (`main`) | Second `/analyze` check immediately after saving #1 (no reload) | Save button resets to enabled `"Save to history"` | Stayed stuck disabled on `"Saved"` (`BUG-04`) | **FAIL** | [`20-local-main-bug-savestate-stuck.png`](screenshots/20-local-main-bug-savestate-stuck.png) |
| `AUTH-05` | Live | Delete saved item in `/history/{id}`, log out, sign back in via `/login`, log out again | Deletion leaves 0 items; logout ends session (`Sign in` prompt); re-login works | Deleted cleanly (`0` items); logout ended session; re-login to `/history` succeeded; logged out cleanly | **PASS** | — |
| `AUTH-06` | Local (`main`) | Register with weak password (`12345678`) on `/register` | `422 WEAK_PASSWORD` + specific UI error message | Backend `422 WEAK_PASSWORD`, UI showed generic `"Something went wrong. Try again."` (`BUG-03`) | **FAIL** | [`14-local-bug-weak-password-generic-error.png`](screenshots/14-local-bug-weak-password-generic-error.png) |
| `AUTH-07` | Local (`main`) | Register duplicate email (`alice.qa@example.test`) on `/register` | `409 EMAIL_TAKEN` + specific UI error message | Backend `409 EMAIL_TAKEN`, UI showed generic `"Something went wrong. Try again."` (`BUG-03`) | **FAIL** | [`15-local-bug-duplicate-email-generic-error.png`](screenshots/15-local-bug-duplicate-email-generic-error.png) |
| `AUTH-08` | Local (`main`) | `/login` with wrong password vs unknown email | Identical `401 WRONG_LOGIN` and UI message `"The email or password is wrong."` | Both returned identical `401` JSON `WRONG_LOGIN` and displayed `"The email or password is wrong."` | **PASS** | — |
| `AUTH-09` | Local (`main`) | Inspect `/register` & `/login` form field accessibility | Visible `<label>` or `aria-label` on email & password inputs | Local `main` inputs have `id=null`, `name=null`, `placeholder=null`, `aria-label=null`, 0 `<label>` (`BUG-05`; fixed on Live) | **FAIL** (Local) / **PASS** (Live) | — |
| `AUTH-10` | Local (DB + In-Process) | Password hashing, session token hashing, & `6` rapid failed logins | Argon2 password hashes, 64-hex SHA-256 session IDs, `429 RATE_LIMITED` + `Retry-After: 60` | DB verified 3/3 accounts `$argon2...`, session IDs 64-char hex; 6th/7th login returned `429 RATE_LIMITED` (`Retry-After: 60`) | **PASS** | — |

---

## 2. Privacy Masking & Authorized Access-Control Testing

### 2.1 Synthetic Privacy Masking Matrix

| Test ID | Env | Synthetic Input / Target | Expected Masked Output | Actual Observed Output | Status | Screenshot |
| --- | --- | --- | --- | --- | --- | --- |
| `PRIV-01` | Live | Bangla scam with synthetic phone/email/OTP fixtures and disguised URL path | All phones, email, OTP, and URL path digits masked; plain-text URL | `masked_text`: `<PHONE>`, `<EMAIL>`, `<OTP>`, `/login/<NUM>`; plain text `<p>` (`0` `<a>` links). **Leak:** `SENSITIVE_PATH` reason bullet showed unmasked path digits (`BUG-01`). | **FAIL** (`BUG-01`) | [`03-live-analyze-scam-bn-light.png`](screenshots/03-live-analyze-scam-bn-light.png) |
| `PRIV-02` | Local | Multi-PII **synthetic** fixture: card/account/phone/email/PIN/OTP/token placeholders and path digits | `<CARD>`, `<ACCOUNT>`, `<PHONE>`, `<EMAIL>`, `<OTP>`, token stripped, `/login/<NUM>` in all fields | `masked_text` & `links[0].display` masked the fixtures; **however** `SENSITIVE_PATH` leaked raw path digits into UI & SQLite `detector_output` (`BUG-01`). | **FAIL** (`BUG-01`) | — |
| `PRIV-03` | Local | Name & address boundary check: `Rahim Uddin, House 14, Dhanmondi, Dhaka — call 01700112233` | Phone masked (`<PHONE>`); name/address unmasked per `/privacy` notice | `Rahim Uddin, House 14, Dhanmondi, Dhaka - call <PHONE>` (matches documented pattern-masking scope) | **PASS** | [`20-local-main-bug-savestate-stuck.png`](screenshots/20-local-main-bug-savestate-stuck.png) |
| `PRIV-04` | Local | Scam report comment with synthetic phone/email fixtures | Stored in `reports.comment_masked` & displayed in `/admin` as `<PHONE>` and `<EMAIL>` | `/admin` UI, `/api/alerts`, and SQLite `reports.comment_masked` (2 rows) showed masked values | **PASS** | [`17-local-admin-dashboard.png`](screenshots/17-local-admin-dashboard.png) |
| `PRIV-05` | Local (DB) | SQLite temp DB (`sentinel_qa_local.db`) post-test audit across `analyses` (12 rows), `saved_checks` (1 row), `reports` (2 rows) | 0 raw PII tokens in `masked_text`, `comment_masked`, and `detector_output` | `masked_text` & `comment_masked`: `0` leaks. `detector_output`: `'01812345678'` leaked in 1 `analyses` & 1 `saved_checks` row via `SENSITIVE_PATH` (`BUG-01`). | **PARTIAL FAIL** | — |
| `PRIV-06` | Local (In-Proc) | `assistant._clean()` with synthetic password, OTP, phone and URL fixtures | Password, OTP, phone masked; link defanged before Gemini call | Returned masked password/OTP/phone and a defanged link | **PASS** | — |

### 2.2 Authorized Access-Control & Security Boundary Matrix

| Test ID | Env | Test Case | Expected Result | Actual Result | Status | Screenshot |
| --- | --- | --- | --- | --- | --- | --- |
| `SEC-01` | Local | Cross-user IDOR read: Bob (`bob.qa@example.test`) requests Alice's `/history/b260a34feee24c3e8572d0708f15d080` | `404 NOT_FOUND` (indistinguishable from nonexistent ID), UI error | `GET /api/history/...` returned `404 NOT_FOUND`; UI displayed `"This no longer exists or has expired."` | **PASS** | [`16-local-idor-blocked.png`](screenshots/16-local-idor-blocked.png) |
| `SEC-02` | Local | Cross-user IDOR delete: Bob sends `DELETE /api/history/b260a34feee24c3e8572d0708f15d080` | `404 NOT_FOUND` | Returned `404 NOT_FOUND` | **PASS** | — |
| `SEC-03` | Local | Ordinary user (`bob.qa`) requests admin endpoints (`/api/stats`, `/api/alerts`, `/api/campaigns`, `/api/auth/me`) | All return `401 LOGIN_REQUIRED` | All 4 returned `401` `{"error":{"code":"LOGIN_REQUIRED","message":"Sign in as an administrator."}}` | **PASS** | — |
| `SEC-04` | Local | Privilege escalation / mass assignment: `POST /api/account/register` with `{"role":"admin","is_admin":true}` | Extra fields ignored; `GET /api/stats` returns `401` | Registered as ordinary account (`201`); `GET /api/stats` returned `401 LOGIN_REQUIRED` | **PASS** | — |
| `SEC-05` | Local | Admin isolation from user history (`/admin` & `/api/alerts` checked as `qa-admin@sentinel.test`) | Zero Alice/Bob/role-test emails or `saved_checks` IDs visible to admin | Confirmed absent from `/admin` UI and `/api/alerts` JSON | **PASS** | [`17-local-admin-dashboard.png`](screenshots/17-local-admin-dashboard.png) |
| `SEC-06` | Local | Cookie `HttpOnly` & `SameSite` flags + `document.cookie` JS access | `sentinel_account` unreadable from `document.cookie`; `HttpOnly; SameSite=strict` | `Set-Cookie` had `HttpOnly; Max-Age=604800; Path=/; SameSite=strict`; `document.cookie` was `""` | **PASS** | — |
| `SEC-07` | Local | Next.js Proxy allowlist: `GET /api/docs`, `/api/openapi.json`, `/api/v1/analyze` | Blocked at proxy with `404 NOT_FOUND` | All 3 returned `404` `{"error":{"code":"NOT_FOUND","message":"Unknown address."}}` | **PASS** | — |
| `SEC-08` | Local | Cross-site CSRF & Trusted Edge IP checks (`npm run test:proxy`, `npm run test:proxy:integration`) | `Sec-Fetch-Site: cross-site` blocked (`403 CROSS_SITE`); untrusted `X-Forwarded-For` ignored | Unit tests (7/7) and integration tests (5/5) passed after final verification | **PASS** | — |
| `SEC-09` | Local | HTTP Security Headers on `GET /` and `GET /api/metrics` | `nosniff`, `DENY`, `no-referrer`, `Cache-Control: no-store` on API | Both had `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: no-referrer`; `/api/metrics` had `cache-control: no-store` | **PASS** | — |

---

## 3. Normal, Edge-Case & Failure-Case Testing

| Test ID | Env | Test Case | Expected Result | Actual Result | Status | Screenshot |
| --- | --- | --- | --- | --- | --- | --- |
| `FUNC-01` | Live | `GET /api/health` and `GET /api/assistant/status` | `200`, `status: "ok"`, `database: "ok"`, all 4 detectors `ok`, assistant `available: true` | `/api/health`: `200` `status: "ok"`, `model_version: "1.2.0"`, `commit: "25cd0ccc..."`; `/api/assistant/status`: `{"available":true}` | **PASS** | — |
| `FUNC-02` | Live | Legitimate OTP notice `"Your OTP is 482913. Do not share it with anyone."` | `low_risk`, `<OTP>` masked | `Low risk`, score `0 / 100`, `Your OTP is <OTP>. Do not share it with anyone.` | **PASS** | [`04-live-analyze-legit-en-dark.png`](screenshots/04-live-analyze-legit-en-dark.png) |
| `FUNC-03` | Live | `/attack-lab` attacker edit (`Lookalike letters`) | Side-by-side comparison showing original vs homograph edit score & reasons | Original `100` (`High risk`) vs Edited `100` (`High risk`); `"The score did not move."` | **PASS** | [`05-live-attack-lab-desktop.png`](screenshots/05-live-attack-lab-desktop.png) |
| `FUNC-04` | Live | `/performance` metrics, confusion matrix, unseen types, edit table | Loads metrics cleanly (`97.2%` recall `70/72`, `3.8%` FPR `35/930`) | All 3 tables & confusion matrix rendered cleanly (`Model 1.2.0, 25 Dec 2026, 01:32`) | **PASS** | [`06-live-performance-desktop.png`](screenshots/06-live-performance-desktop.png) |
| `FUNC-05` | Local | Admin campaign grouping (`bkash-cam1.example/a` + `bkash-cam2.example/a`), confirm Scam, then test brand-new `bkash-cam3-new.example/a` | 2 checks grouped as 1 campaign; confirming marks unseen link message `high_risk` via `CONFIRMED_CAMPAIGN` | Grouped as 1 campaign (`2 checks`); resolved `"All are scams"`; new link scored `100` (`high_risk`) with `CONFIRMED_CAMPAIGN` | **PASS** | [`17-local-admin-dashboard.png`](screenshots/17-local-admin-dashboard.png) |
| `EDGE-01` | Local | Whitespace + invisible zero-width chars `"   \u200b  "` | `422 INVALID_INPUT` | `422 INVALID_INPUT` (`"text: Enter a message or a link that contains words."`) | **PASS** | — |
| `EDGE-02` | Local | Very short input `"hi"` | Valid `200` judgment without crashing (`low_risk` when score < 40; `TOO_SHORT` -> `needs_review` only when short input scores >= 40 per `detectors.py:278`) | `200`, `low_risk`, score `0` | **PASS** | — |
| `EDGE-03` | Local | Emoji Unicode code-point highlight offsets (`"🚨🔥 জরুরি! আপনার বিকাশ একাউন্ট বন্ধ হবে, এখনই OTP দিন http://bkash-alert.xyz"`) | `high_risk`; `<mark>` highlights align on whole Bangla words without UTF-16 split corruption | `200`, `high_risk`, score `100`; UI highlighted `["আপনার","একাউন্ট","বন্ধ","হবে,","এখনই","দিন"]` cleanly | **PASS** | — |
| `EDGE-04` | Local | Cyrillic homograph URL `"http://bkаsh.com/login"` (`а` U+0430) | Detected as lookalike/impersonation | `200`, `high_risk`, score `96`, `LOOKALIKE_CHARACTERS`, `BRAND_IN_ADDRESS` (`bKash: bkаsh.com`) | **PASS** | — |
| `EDGE-05` | Local | Lone shortener URL `"https://bit.ly/3xAmPle"` | `needs_review` (`SHORTENED_LINK`) | `200`, `needs_review`, score `10`, `SHORTENED_LINK` (`bit.ly`) | **PASS** | — |
| `EDGE-06` | Local | Length boundaries: `5000` chars vs `5001` chars | `5000` -> `200`; `5001` -> `422 INVALID_INPUT` | `5000` -> `200` (`low_risk`, `0`); `5001` -> `422 INVALID_INPUT` | **PASS** | — |
| `EDGE-07` | Local | Link count & body size boundaries: `11` links vs `70,000`-byte body | `11` links -> `422 TOO_MANY_LINKS`; `70 KB` -> `413 TOO_LARGE` | `11` links -> `422 TOO_MANY_LINKS`; `70,011` bytes -> `413 TOO_LARGE` | **PASS** | — |
| `FAIL-01` | Local | Assistant unconfigured (`GEMINI_API_KEY=""`) + consent check | `/status` `{"available":false}`, widget hidden; `consent:false` -> `422 CONSENT_REQUIRED`; `consent:true` -> `503 ASSISTANT_UNAVAILABLE` | Exact match: widget hidden, `422 CONSENT_REQUIRED`, `503 ASSISTANT_UNAVAILABLE` | **PASS** | — |
| `FAIL-02` | Local | Backend offline (`127.0.0.1:8011` stopped while Next.js `:3011` runs) | `/api/health` `503` `{"status":"down"}`; `/api/analyze` `502 BACKEND_DOWN`; localized EN & BN UI banner | Confirmed `503` health, `502 BACKEND_DOWN`, EN `"The analysis service is not running. Try again shortly."`, BN `"বিশ্লেষণ সেবা এখন বন্ধ আছে। একটু পরে চেষ্টা করুন।"` | **PASS** | [`18-local-failure-backend-down.png`](screenshots/18-local-failure-backend-down.png) |
| `FAIL-03` | Local (In-Proc) | Missing/corrupted model manifest (`MODELS_DIR` empty) | `/health` `status: "degraded"`; `/api/v1/analyze` fails closed with `503 MODELS_UNAVAILABLE` | Confirmed `/health` `200` `degraded` and `/api/v1/analyze` `503 MODELS_UNAVAILABLE` | **PASS** | — |

---

## 4. Mobile, Tablet & Desktop Responsiveness

| Viewport | Env | Pages Checked | `scrollWidth <= innerWidth` | Layout & Navigation Observations | Status | Screenshot |
| --- | --- | --- | --- | --- | --- | --- |
| **Desktop (`1440x900`)** | Live | `/`, `/analyze`, `/attack-lab`, `/performance`, `/history`, `/history/{id}`, `/privacy`, `/safety-guide`, `/help-support` | **PASS** (`1433 <= 1440` on `/`, `1425 <= 1440` on `/attack-lab`, `/performance`) | Multi-column grids, tables, and sticky header align cleanly without clipping | **PASS** | [`01-live-home-bn-light-desktop.png`](screenshots/01-live-home-bn-light-desktop.png), [`06-live-performance-desktop.png`](screenshots/06-live-performance-desktop.png) |
| **Tablet (`768x1024`)** | Live | `/`, `/performance` | **PASS** (`761 <= 768` on `/`, `753 <= 768` on `/performance`) | Tables scroll gracefully inside containers; cards stack cleanly with readable padding | **PASS** | [`10-live-tablet-768x1024.png`](screenshots/10-live-tablet-768x1024.png) |
| **Mobile (`375x812`)** | Live | `/`, `/analyze`, `/performance`, open menu drawer (signed in) | **PASS** (`375 <= 375` across all 3 pages) | Zero overflow; live mobile drawer displays `History` and `Log out` cleanly (`BUG-02` fixed on live) | **PASS** | [`11-live-mobile-375x812.png`](screenshots/11-live-mobile-375x812.png), [`12-live-mobile-drawer-auth.png`](screenshots/12-live-mobile-drawer-auth.png) |
| **Mobile (`375x812`)** | Local (`main`) | Open menu drawer while signed in | **PASS** (`375 <= 375`) | **Defect (`BUG-02`):** Drawer displays `Login` instead of `History`/`Logout` when signed in | **FAIL** | [`19-local-main-bug-mobile-drawer.png`](screenshots/19-local-main-bug-mobile-drawer.png) |

---

## 5. Bangla / English & Light / Dark Mode Verification

| Combination | Env | Verified Pages & Elements | Observations | Status | Screenshot |
| --- | --- | --- | --- | --- | --- |
| **Bangla (`bn`) + Light Mode** | Live | `/`, `/analyze`, `/privacy`, `/safety-guide`, `/help-support` | `<html lang="bn" class="light">`, `rgb(247, 250, 249)` background; Bangla digits (`১০০ / ১০০`) in scores; `/privacy` H1 (`গোপনীয়তা তথ্য`) and signed-in header (`ইতিহাস`, `লগআউট`) fully localized on live | **PASS** | [`01-live-home-bn-light-desktop.png`](screenshots/01-live-home-bn-light-desktop.png), [`13-live-bn-privacy-header.png`](screenshots/13-live-bn-privacy-header.png) |
| **English (`en`) + Dark Mode** | Live | `/`, `/analyze` | `<html lang="en" class="dark">`, `rgb(9, 25, 35)` background; high contrast across cards, verdict badges, and textareas | **PASS** | [`02-live-home-en-dark-desktop.png`](screenshots/02-live-home-en-dark-desktop.png), [`04-live-analyze-legit-en-dark.png`](screenshots/04-live-analyze-legit-en-dark.png) |
| **Bangla (`bn`) + Light Mode** | Local (`main`) | `/`, `/privacy`, header (signed in), `/analyze` (`502` error banner) | `502` Bangla error localized properly; **however** header showed English `History`/`Logout`, `/privacy` H1 showed `Privacy information`, and `/` showed disabled `শীঘ্রই` buttons (`BUG-05`) | **FAIL** (`BUG-05`) | [`21-local-main-bug-bn-privacy-header.png`](screenshots/21-local-main-bug-bn-privacy-header.png) |

---

## 6. Automated Test Suite & Dataset Licence Verification Summary

### Automated Checks Executed Locally (on `origin/main` `42a7652`)
- **Backend `pytest`:** `165 passed, 1 skipped` (`PostgreSQL only` upgrade/rollback test skipped when `TEST_DATABASE_URL` is unset).
- **Frontend Lint & Typecheck:** `npm run lint` (`eslint .`) and `npm run typecheck` (`next typegen && tsc --noEmit`) passed (`0` errors).
- **Frontend Build:** `npm run build` (`next build`, Turbopack) compiled and generated all 17 static/dynamic routes.
- **Proxy Unit & Integration Tests:** `npm run test:proxy` (`7/7` passed) and `npm run test:proxy:integration` (`5/5` passed).

### Dataset Licence Summary
All 8 external datasets and feeds were verified against primary DOI/API/Terms records on **25 December 2026** and documented in full in [`docs/DATASET_LICENSES.md`](DATASET_LICENSES.md):
- **Permissive Attribution / Open Source (`CC BY 4.0` / `MIT`):** `BTTC`, `SMS Phishing Dataset`, `PhiUSIIL`, `Financial Scams Detection`, `Labeled Bangla SMS Spam and Ham (2026)`, and `BnSentMix`.
- **Non-Commercial / Academic-Only Constraints:**
  1. **`Bangalabarta`** (`10.17632/jfkfbw3gzh.3`) is **`CC BY-NC-SA 4.0`** — used to train `text.joblib` & `similarity.joblib` and excerpted in `label_review.csv`. **Must not be used commercially** without author permission or retraining without Bangalabarta.
  2. **`OpenPhish Community Feed`** (`https://openphish.com/feed.txt`, configured in `render.yaml`) is governed by **OpenPhish Terms of Use** permitting **personal/academic/independent research only** and prohibiting organizational security operations, customer protection, or commercial product usage without a paid subscription.
