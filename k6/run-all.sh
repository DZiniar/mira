#!/usr/bin/env bash
# Run the Mira k6 suite and keep every summary next to its log.
#
# Usage:
#   ./k6/run-all.sh                  # smoke + load scenarios
#   ./k6/run-all.sh 01 03 06         # only files whose name starts with these
#   ./k6/run-all.sh all              # every scenario, including 14 (stress)
#
# Environment:
#   BASE_URL       API origin (default http://localhost:3000)
#   DEMO_EMAIL     demo account email (default demo@mira.dev)
#   DEMO_PASSWORD  demo account password (default mira-demo-2026)
#   OUT            result directory (default k6/results/<UTC timestamp>)

set -u -o pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_URL="${BASE_URL:-http://localhost:3000}"
DEMO_EMAIL="${DEMO_EMAIL:-demo@mira.dev}"
DEMO_PASSWORD="${DEMO_PASSWORD:-mira-demo-2026}"
OUT="${OUT:-$ROOT/results/$(date -u +%Y-%m-%dT%H%M%SZ)}"

mkdir -p "$OUT"

if ! command -v k6 >/dev/null 2>&1; then
  echo "k6 is not installed. See https://grafana.com/docs/k6/latest/set-up/install-k6/" >&2
  exit 1
fi

# The default suite skips the 21-minute stress ramp and the 4-hour soak.
selected=("$@")
if [ ${#selected[@]} -eq 0 ]; then
  selected=(01 02 03 04 05 06 07 08 09 10 11 12 13)
fi
if [ "${selected[0]}" = "all" ]; then
  selected=(01 02 03 04 05 06 07 08 09 10 11 12 13 14 15)
fi

failed=0
for test in "$ROOT"/tests/*.js; do
  name="$(basename "$test" .js)"
  keep=0
  for prefix in "${selected[@]}"; do
    case "$name" in "$prefix"*) keep=1 ;; esac
  done
  [ "$keep" = 1 ] || continue

  echo "==> $name"
  k6 run \
    --summary-export "$OUT/$name.json" \
    -e BASE_URL="$BASE_URL" \
    -e DEMO_EMAIL="$DEMO_EMAIL" \
    -e DEMO_PASSWORD="$DEMO_PASSWORD" \
    "$test" 2>&1 | tee "$OUT/$name.log"
  code=${PIPESTATUS[0]}
  if [ "$code" -ne 0 ]; then
    echo "    threshold or runtime failure (exit $code)" | tee -a "$OUT/FAILURES"
    failed=$((failed + 1))
  fi
done

echo "results: $OUT"
echo "failures: $failed"
exit "$failed"
