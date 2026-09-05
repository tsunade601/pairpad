#!/usr/bin/env bash
set -Eeuo pipefail

FRONTEND_URL="${PAIRPAD_FRONTEND_URL:-http://127.0.0.1}"
BACKEND_URL="${PAIRPAD_BACKEND_URL:-http://127.0.0.1:5000}"
WORKER_URL="${PAIRPAD_WORKER_URL:-}"

curl --fail --silent --show-error --retry 20 --retry-delay 2 "${FRONTEND_URL%/}/healthz" >/dev/null
curl --fail --silent --show-error --retry 20 --retry-delay 2 "${BACKEND_URL%/}/health" >/dev/null
curl --fail --silent --show-error --retry 20 --retry-delay 2 "${BACKEND_URL%/}/ready" >/dev/null

if [[ -n "$WORKER_URL" ]]; then
  curl --fail --silent --show-error --retry 20 --retry-delay 2 "${WORKER_URL%/}/health" >/dev/null
fi

printf 'Release smoke health checks passed.\n'
