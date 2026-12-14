#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../.."
npm run build -w api

compose=(docker compose -f compose.test.yml -p "time-tracker-test-$$-$RANDOM")
cleanup() {
  "${compose[@]}" down --volumes
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

"${compose[@]}" up --detach --wait --wait-timeout 60
address=$("${compose[@]}" port postgres 5432)
export TEST_DATABASE_URL="postgresql://test:test@${address}/time_tracker_test"

node --test apps/api/test/timer.test.mjs
