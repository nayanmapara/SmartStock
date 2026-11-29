#!/usr/bin/env bash
# Start the SmartStock API (http://127.0.0.1:5000) and web app (http://localhost:5173)
# together. Press Ctrl+C once to stop both.   Usage: ./scripts/dev.sh
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VPY="$ROOT/api/.venv/bin/python"

if [ ! -x "$VPY" ] || [ ! -d "$ROOT/web/node_modules" ]; then
  echo "SmartStock isn't set up yet. Running ./scripts/setup.sh first..."
  "$ROOT/scripts/setup.sh" || exit 1
fi

PORT="$(grep -E '^FLASK_PORT=' "$ROOT/api/.env" 2>/dev/null | cut -d= -f2)"; PORT="${PORT:-5000}"
if (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; then
  echo "Port $PORT is already in use (another API still running?). Close it or change FLASK_PORT in api/.env."; exit 1
fi

( cd "$ROOT/api" && exec "$VPY" run.py ) &
API_PID=$!
stop() { trap - INT TERM EXIT; echo; echo "Stopping SmartStock..."; kill $API_PID 2>/dev/null; wait $API_PID 2>/dev/null; exit 0; }
trap stop INT TERM EXIT
sleep 2
kill -0 $API_PID 2>/dev/null || { echo "The API failed to start (see the error above)."; exit 1; }

cd "$ROOT/web" && npm run dev
