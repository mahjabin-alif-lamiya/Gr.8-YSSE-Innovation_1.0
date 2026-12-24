#!/usr/bin/env bash
# One user's whole path through Next.js: register, check, save, read, delete, sign out. Usage: account.smoke.sh <site>
set -euo pipefail
site=$1 jar=$(mktemp) other=$(mktemp)
trap 'rm -f "$jar" "$other"' EXIT
email="smoke-$RANDOM$RANDOM@example.test"
login="{\"email\":\"$email\",\"password\":\"smoke pass phrase\"}"
question='{"message":"What is phishing?","language":"en"}'
json='content-type: application/json'
call() { curl -s -b "$jar" -c "$jar" -H "$json" "$@"; }
status() { call -o /dev/null -w '%{http_code}' "$@"; }
expect() { [ "$2" = "$3" ] || { echo "FAILED $1: expected $2, got $3"; exit 1; }; echo "ok $1"; }
field() { python3 -c "import json,sys; print(json.load(sys.stdin)['$1'])"; }

expect "guest has no history" 401 "$(status "$site/api/history")"
expect "register" 201 "$(status "$site/api/account/register" -d "$login")"
expect "same email again" 409 "$(curl -s -o /dev/null -w '%{http_code}' -H "$json" "$site/api/account/register" -d "$login")"
expect "me" "$email" "$(call "$site/api/account/me" | field email)"
analysis=$(call "$site/api/analyze" -d '{"text":"Your bKash account will be blocked. Send your PIN now 01712345678"}' | field id)
record=$(call "$site/api/history" -d "{\"analysis_id\":\"$analysis\"}" | field id)
expect "list" 1 "$(call "$site/api/history" | field total)"
expect "phone number is masked" 0 "$(call "$site/api/history/$record" | grep -c 01712345678 || true)"
expect "guest cannot open it" 401 "$(curl -s -o /dev/null -w '%{http_code}' "$site/api/history/$record")"
expect "user is not an administrator" 401 "$(status "$site/api/stats")"
expect "another website is refused" 403 "$(status -X DELETE -H 'sec-fetch-site: cross-site' "$site/api/history/$record")"
expect "delete" 204 "$(status -X DELETE "$site/api/history/$record")"
cp "$jar" "$other"
expect "sign out" 204 "$(status -X POST "$site/api/account/logout")"
expect "a copied cookie is dead" 401 "$(curl -s -o /dev/null -w '%{http_code}' -b "$other" "$site/api/account/me")"
expect "assistant asks for consent first" 422 "$(status "$site/api/assistant/chat" -d "$question")"
