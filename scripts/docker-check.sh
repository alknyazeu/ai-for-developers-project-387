#!/usr/bin/env bash
# Builds the image, starts it on an unusual port and checks what it serves.
set -euo pipefail
cd "$(dirname "$0")/.."

image=calendar:check
port=9191
container=

cleanup() {
  local status=$?
  if [ -n "$container" ]; then
    [ "$status" = 0 ] || docker logs "$container"
    docker rm --force "$container" >/dev/null
  fi
}
trap cleanup EXIT

docker build --tag "$image" .
# Docker chooses a free port of this machine.
container=$(docker run --detach --env PORT=$port --publish "127.0.0.1::$port" "$image")
url="http://$(docker port "$container" "$port/tcp")"

deadline=$((SECONDS + 60))
while [ $SECONDS -lt $deadline ]; do
  if curl -fs --max-time 5 "$url/actuator/health" >/dev/null; then break; fi
  if [ "$(docker inspect --format '{{.State.Running}}' "$container")" != true ]; then
    echo "FAILED: the container has stopped" >&2
    exit 1
  fi
  sleep 1
done

expect() {
  local path=$1 expected=$2 actual
  actual=$(curl -s --max-time 5 -o /dev/null -w '%{http_code} %{content_type}' "$url$path") || true
  if [[ "$actual" != "$expected"* ]]; then
    echo "FAILED $path: expected \"$expected\", got \"$actual\"" >&2
    return 1
  fi
  echo "ok $path: $actual"
}

expect /actuator/health 200
expect /api/ping "200 application/json"
expect /booking "200 text/html"
expect /api/nope "404 application/problem+json"
expect /assets/nope.js "404 application/problem+json"
