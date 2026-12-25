#!/usr/bin/env bash
# Starts the API, waits for its models, then opens the public port. If either process stops, the container stops too,
# so the host restarts it.
set -euo pipefail
PROXY_KEY=$(python -c "import secrets; print(secrets.token_hex(32))")
export PROXY_KEY BACKEND_PROXY_KEY=$PROXY_KEY BACKEND_URL=http://127.0.0.1:8000
uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log &  # the log would keep visitor addresses
api=$!
until python -c "import socket; socket.create_connection(('127.0.0.1', 8000), 1)" 2>/dev/null; do
  kill -0 "$api" || exit 1
  sleep 1
done
HOSTNAME=0.0.0.0 node web/server.js &
wait -n
exit 1
