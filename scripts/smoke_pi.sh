#!/usr/bin/env bash
# Start-up check of the Pi setup: starts deploy/pi/compose.yaml with a locally built calendar
# image and a stand-in for OMV on port 8080, checks it, and takes it down again.
#
# Usage: scripts/smoke_pi.sh <image> <tag> [work-folder]
#
# Needs Docker with Compose, curl and dig, on a Linux machine whose ports 53 (on 127.0.0.2),
# 80, 3000 and 8080 are free. All test data goes under the work folder (default .scratch/smoke).
set -euo pipefail

image="${1:?usage: smoke_pi.sh <image> <tag> [work-folder]}"
tag="${2:?usage: smoke_pi.sh <image> <tag> [work-folder]}"
repo="$(cd "$(dirname "$0")/.." && pwd)"
work="${3:-$repo/.scratch/smoke}"

# A loopback address stands in for the Pi's Tailscale address.
dns=127.0.0.2
# Any address under 127.0.0.0/8 is this machine, so each one acts as a separate device.
flooder=127.0.0.7
neighbour=127.0.0.8
# The calendar's rate limit: requests per 60 seconds for one device.
limit=120
# Stands in for the Pi's service account. Not 1000, the image's own user, so the check shows
# that the calendar works under another account.
service_id=990

mkdir -p "$work/data"
work="$(cd "$work" && pwd)"
chown "$service_id:$service_id" "$work/data" 2>/dev/null ||
  sudo chown "$service_id:$service_id" "$work/data"
cp "$repo/deploy/pi/compose.yaml" "$repo/deploy/pi/nginx.conf" "$repo/deploy/pi/Corefile" "$work/"

cat >"$work/.env" <<EOF
TAILSCALE_ADDRESS=$dns
CALENDAR_IMAGE=$image
CALENDAR_VERSION=$tag
CALENDAR_UID=$service_id
CALENDAR_GID=$service_id
CALENDAR_DATA_DIR=$work/data
EOF

# The stand-in answers with what it was sent, so the check can see the headers nginx passes on.
cat >"$work/standin.conf" <<'EOF'
events {}
http {
    server {
        listen 127.0.0.1:8080;
        location / {
            default_type text/plain;
            return 200 "omv-standin host=$http_host xff=$http_x_forwarded_for\n";
        }
    }
}
EOF

cat >"$work/compose.smoke.yaml" <<'EOF'
services:
  omv-standin:
    image: nginx:1.30-alpine
    network_mode: host
    volumes:
      - ./standin.conf:/etc/nginx/nginx.conf:ro
EOF

compose() {
  docker compose --project-directory "$work" -p calendar-smoke \
    -f "$work/compose.yaml" -f "$work/compose.smoke.yaml" "$@"
}

finish() {
  status=$?
  if [[ $status -ne 0 ]]; then
    echo "--- container logs ---"
    compose ps -a || true
    compose logs --no-color --tail 100 || true
  fi
  compose down --remove-orphans || true
  exit "$status"
}
trap finish EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

pass() {
  echo "ok: $*"
}

# request <name> <path> [curl options]: asks port 80 under that name. Sets $code and $body.
request() {
  local name=$1 path=$2
  shift 2
  : >"$work/body"
  code=$(curl -s --max-time 10 -o "$work/body" -w '%{http_code}' \
    -H "Host: $name" "$@" "http://127.0.0.1$path") || true
  body=$(cat "$work/body")
}

# wait_for <what> <command>: runs the command until it succeeds, for up to a minute.
wait_for() {
  local what=$1
  shift
  for _ in $(seq 60); do
    if "$@" >/dev/null 2>&1; then
      pass "$what is ready"
      return
    fi
    sleep 1
  done
  fail "$what did not become ready"
}

resolve() {
  dig +short +time=2 +tries=1 "@$dns" "$1" A
}

answers_dns() {
  [[ "$(resolve calendar.home.arpa)" == "$dns" ]]
}

compose up -d

wait_for "the calendar behind nginx" curl -fsS --max-time 5 -H "Host: calendar.local" http://127.0.0.1/
wait_for "the OMV stand-in behind nginx" curl -fsS --max-time 5 -H "Host: omv.local" http://127.0.0.1/
wait_for "CoreDNS" answers_dns

for name in calendar.local calendar.home.arpa; do
  request "$name" /
  [[ $code == 200 && $body == *'<div id="root">'* ]] || fail "$name / answered $code, not the calendar page"
  request "$name" /changes
  [[ $code == 200 && $body == *'<div id="root">'* ]] || fail "$name /changes answered $code, not the calendar page"
  request "$name" /api/change-log
  [[ $code == 200 && $body == *'"entries"'* ]] || fail "$name /api/change-log answered $code"
  pass "$name serves the calendar"
done

request calendar.home.arpa /api/events -H "Content-Type: application/json" \
  --data '{"title":"Smoke check","category":"Other","start":"2030-01-01T10:00:00.000Z","end":"2030-01-01T11:00:00.000Z","editor":"testuser"}'
[[ $code == 201 ]] || fail "adding an event answered $code: $body"
request calendar.local /api/change-log
[[ $body == *'Smoke check'* ]] || fail "the added event is not in the change log"
pass "an event can be added, so the data folder is writable"

owner=$(stat -c '%u:%g' "$work/data/calendar.db")
[[ $owner == "$service_id:$service_id" ]] || fail "the database belongs to $owner, not the service account"
pass "the calendar runs as the service account"

for name in omv.local omv.home.arpa; do
  request "$name" /
  [[ $code == 200 && $body == "omv-standin host=$name "* ]] || fail "$name did not reach the stand-in: $code $body"
  pass "$name reaches OMV's port"
done

# closed <description> <curl options>: the connection must close with no response at all,
# which curl reports as exit status 52.
closed() {
  local what=$1
  shift
  local status=0
  curl -s --max-time 10 -o /dev/null "$@" http://127.0.0.1/ || status=$?
  [[ $status -eq 52 ]] || fail "$what got a response or another error (curl exit $status)"
  pass "$what gets no response"
}

# The Pi's own name, a Tailscale-style name, another name and a bare address.
for name in raspberrypi raspberrypi.local pi.example.com calendar.example.com 127.0.0.1; do
  closed "the name $name" -H "Host: $name"
done
closed "a request without a Host header" -H "Host:"

request omv.local / -H "X-Forwarded-For: 203.0.113.9"
[[ $body == "omv-standin host=omv.local xff=127.0.0.1" ]] || fail "a forged X-Forwarded-For was passed on: $body"
pass "a forged X-Forwarded-For is replaced with the real address"

# One device uses up its limit while naming a different address each time. The limit still
# holds only if the calendar counts the real address.
for i in $(seq "$limit"); do
  request calendar.local /api/change-log --interface "$flooder" -H "X-Forwarded-For: 203.0.113.$i"
  [[ $code == 200 ]] || fail "request $i of $limit answered $code"
done
request calendar.local /api/change-log --interface "$flooder" -H "X-Forwarded-For: 203.0.113.200"
[[ $code == 429 ]] || fail "request $((limit + 1)) with forged headers answered $code, not 429"
pass "forged headers do not escape the request limit"

request calendar.local /api/change-log --interface "$neighbour"
[[ $code == 200 ]] || fail "a second device answered $code while the first is limited"
request calendar.local /api/change-log --interface "$neighbour" -H "X-Forwarded-For: $flooder"
[[ $code == 200 ]] || fail "a device could be counted under another's address: $code"
pass "another device is still served"

for name in calendar.home.arpa omv.home.arpa; do
  answer=$(resolve "$name") || true
  [[ $answer == "$dns" ]] || fail "CoreDNS answered '$answer' for $name"
  pass "CoreDNS answers $name"
done
answer=$(resolve other.home.arpa) || true
[[ -z $answer ]] || fail "CoreDNS answered '$answer' for other.home.arpa"
pass "CoreDNS gives no address for another name"

echo "All start-up checks passed."
