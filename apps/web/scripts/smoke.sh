#!/usr/bin/env bash
set -euo pipefail

PORT="${SMOKE_PORT:-3099}"
BASE="http://localhost:$PORT"
OPEN_ROUTES=("/" "/robots.txt" "/sitemap.xml" "/sign-in" "/how-to-play" "/fairness" "/privacy")
GUARDED_ROUTES=("/play" "/welcome" "/table/1" "/history")
LOG="$(mktemp)"

pnpm exec next start --port "$PORT" >"$LOG" 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; rm -f "$LOG"' EXIT

for _ in $(seq 1 60); do
  if curl -s -o /dev/null "$BASE/robots.txt"; then break; fi
  sleep 1
done

FAILED=0
HEADERS="$(curl -s -D - -o /dev/null --max-time 30 "$BASE/sign-in" | tr -d '\r')"
for header in "strict-transport-security: max-age=63072000; includeSubDomains" "x-content-type-options: nosniff" "referrer-policy: strict-origin-when-cross-origin" "permissions-policy: camera=(), microphone=(), geolocation=(), browsing-topics=()" "x-frame-options: DENY" "content-security-policy: frame-ancestors 'none'"; do
  if echo "$HEADERS" | grep -qiF "$header"; then echo "header ok: $header"; else echo "header missing: $header"; FAILED=1; fi
done
for route in "${OPEN_ROUTES[@]}"; do
  status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$BASE$route")"
  echo "$status $route"
  [ "$status" = "200" ] || FAILED=1
done

IMAGE_TYPE="$(curl -s -o /dev/null -w '%{content_type}' --max-time 30 "$BASE/opengraph-image")"
echo "share image: $IMAGE_TYPE"
[ "$IMAGE_TYPE" = "image/png" ] || FAILED=1
LANDING="$(curl -s --max-time 30 "$BASE/")"
if echo "$LANDING" | grep -q 'property="og:image"' && echo "$LANDING" | grep -q 'name="twitter:card" content="summary_large_image"'; then
  echo "share tags ok"
else
  echo "share tags missing"
  FAILED=1
fi

for icon in /icon /apple-icon; do
  ICON_TYPE="$(curl -s -o /dev/null -w '%{content_type}' --max-time 30 "$BASE$icon")"
  echo "icon $icon: $ICON_TYPE"
  [ "$ICON_TYPE" = "image/png" ] || FAILED=1
done
for page in /how-to-play /fairness; do
  PAGE="$(curl -s --max-time 30 "$BASE$page")"
  if echo "$PAGE" | grep -q "property=\"og:url\" content=\"[^\"]*$page\"" \
    && echo "$PAGE" | grep -q "rel=\"canonical\" href=\"[^\"]*$page\"" \
    && echo "$PAGE" | grep -q 'property="og:image"' \
    && echo "$PAGE" | grep -q 'name="twitter:card" content="summary_large_image"'; then
    echo "share tags ok: $page"
  else
    echo "share tags wrong: $page"
    FAILED=1
  fi
done

LANDING_LIMIT_KB=400
LANDING_KB=0
for script in $(curl -s --max-time 30 "$BASE/" | grep -o 'src="/_next/static/[^"]*\.js"' | sed 's/src="//;s/"$//' | sort -u); do
  LANDING_KB=$((LANDING_KB + $(curl -s --max-time 30 "$BASE$script" | gzip -9 | wc -c) / 1024))
done
echo "landing first-load JavaScript: ${LANDING_KB} KB gzipped (limit ${LANDING_LIMIT_KB} KB)"
[ "$LANDING_KB" -le "$LANDING_LIMIT_KB" ] || FAILED=1

for route in "${GUARDED_ROUTES[@]}"; do
  expected="/sign-in?next=$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$route")"
  for cookie in "" "busted-session=forged.not.valid"; do
    result="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 30 ${cookie:+-H "Cookie: $cookie"} "$BASE$route")"
    status="${result%% *}"
    location="${result#* }"
    echo "$status $route ${cookie:+(forged session) }-> ${location#$BASE}"
    if [ "$status" != "307" ] || [ "${location#$BASE}" != "$expected" ]; then FAILED=1; fi
  done
done

if [ "$FAILED" -ne 0 ]; then
  echo "Smoke test failed. Server log:"
  cat "$LOG"
  exit 1
fi
echo "The production build serves every open route and guards every game route."
