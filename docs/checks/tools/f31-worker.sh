#!/bin/bash
# Execute the local-only header verification from CI, with temporary files under docs/checks.
set -euo pipefail
export WRANGLER_SEND_METRICS=false
export HEADERS_BASE_URL=http://127.0.0.1:8788
export TMPDIR="$PWD/docs/checks/tools/.pw-results/f31-${F31_ATTEMPT:-1}/worker"
mkdir -p "$TMPDIR"
if lsof -nP -iTCP:8788 -sTCP:LISTEN >/dev/null 2>&1; then
  printf 'Port 8788 already in use\n' >&2
  exit 1
fi
run_header_tests() (
  local pattern=$1
  shift
  wrangler_log=$(mktemp)
  ./node_modules/.bin/wrangler dev --config wrangler.jsonc --local --ip 127.0.0.1 --port 8788 "$@" > "$wrangler_log" 2>&1 &
  wrangler_pid=$!

  cleanup() {
    local status=$?
    kill "$wrangler_pid" 2>/dev/null || true
    wait "$wrangler_pid" 2>/dev/null || true
    if (( status != 0 )); then
      cat "$wrangler_log"
    fi
    rm -f "$wrangler_log"
  }
  trap cleanup EXIT

  for attempt in {1..60}; do
    if ! kill -0 "$wrangler_pid" 2>/dev/null; then
      echo "Wrangler exited before the Worker was ready." >&2
      exit 1
    fi
    if curl --fail --silent --max-time 1 --output /dev/null "$HEADERS_BASE_URL/"; then
      npx playwright test e2e/headers.spec.ts --grep "$pattern"
      exit 0
    fi
    sleep 1
  done

  echo "Timed out waiting for the Worker at $HEADERS_BASE_URL." >&2
  exit 1
)

run_header_tests '.*'

# The local asset server also reads _headers. Remove it from a copy
# of the assets so the assertions depend on the Worker's own headers.
echo "Checking response headers with the Worker as the only source."
isolated_assets=$(mktemp -d)
trap 'rm -rf "$isolated_assets"' EXIT
cp -R dist/. "$isolated_assets/"
rm "$isolated_assets/_headers"
run_header_tests 'response headers' --assets "$isolated_assets"
