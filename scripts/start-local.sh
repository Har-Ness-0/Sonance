#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

PG_BIN="/usr/lib/postgresql/16/bin"
PG_DATA="$ROOT_DIR/.local-pg/data"
PG_SOCK="$ROOT_DIR/.local-pg/run"

mkdir -p "$PG_SOCK"

if [ ! -f "$PG_DATA/PG_VERSION" ]; then
  echo "Initializing local PostgreSQL cluster..."
  "$PG_BIN/initdb" -D "$PG_DATA" -U sonance --auth=trust --encoding=UTF8 --no-locale
fi

if ! "$PG_BIN/pg_ctl" -D "$PG_DATA" status >/dev/null 2>&1; then
  echo "Starting local PostgreSQL on 127.0.0.1:5433..."
  "$PG_BIN/pg_ctl" -D "$PG_DATA" -l "$ROOT_DIR/.local-pg/postgres.log" -o "-p 5433 -k $PG_SOCK -h 127.0.0.1" start
fi

psql -h 127.0.0.1 -p 5433 -U sonance -d postgres -tc "SELECT 1 FROM pg_database WHERE datname = 'sonance'" | grep -q 1 \
  || createdb -h 127.0.0.1 -p 5433 -U sonance sonance

TTS_PID=""
cleanup() {
  if [ -n "$TTS_PID" ] && kill -0 "$TTS_PID" 2>/dev/null; then
    kill "$TTS_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

if ! ss -tln 2>/dev/null | grep -q ":8001 "; then
  echo "Starting Chatterbox TTS server on http://127.0.0.1:8001..."
  "$ROOT_DIR/.venv/bin/python" -m uvicorn chatterbox_tts_local:app --host 127.0.0.1 --port 8001 &
  TTS_PID=$!
else
  echo "Chatterbox TTS server already running on port 8001."
fi

echo "Starting Next.js dev server on http://localhost:3000..."
exec npm run dev
