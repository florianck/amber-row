# shellcheck shell=bash

COLD_START_LIMIT_SECONDS=5

missing_commands() {
  local command
  for command in "$@"; do
    command -v "$command" >/dev/null 2>&1 || printf '%s\n' "$command"
  done
}

# An x-vercel-id is the chain of regions a request passed, ending with the function's region and the request id.
region_of_vercel_id() {
  local id="$1"
  id="${id%::*}"
  printf '%s\n' "${id##*::}"
}

# status_answer URL WRITE_OUT asks production's status endpoint and prints what curl's --write-out names, but only when
# the app itself answered: a proxy, a firewall or a login page in between answers fast and without Vercel's headers.
status_answer() {
  local url="${1%/}/api/status" body answer
  body=$(mktemp)
  if ! answer=$(curl --silent --show-error --output "$body" --write-out "%{http_code} $2" "$url"); then
    rm -f "$body"
    return 1
  fi
  if [[ "${answer%% *}" != "200" ]]; then
    printf '%s answered %s: %s\n' "$url" "${answer%% *}" "$(head -c 200 "$body" | tr -s '\n' ' ')" >&2
    rm -f "$body"
    return 1
  fi
  rm -f "$body"
  printf '%s\n' "${answer#* }"
}

function_region() {
  local id
  id=$(status_answer "$1" '%header{x-vercel-id}') || return 1
  region_of_vercel_id "$id"
}

seconds_to_answer() { status_answer "$1" '%{time_total}'; }

within_seconds() { awk -v seconds="$1" -v limit="$2" 'BEGIN { exit !(seconds <= limit) }'; }

vcr_images() {
  local repository
  vercel vcr ls --json | jq -r '.repositories[].name' | while read -r repository; do
    printf '%s\t%s\n' "$repository" "$(vercel vcr image ls "$repository" --json | jq '.images | length')"
  done
}

answers_without_login() {
  [[ "$(curl --silent --output /dev/null --write-out '%{http_code}' "${1%/}/api/status")" == "200" ]]
}

sentry_dsn_in_eu() { [[ "$1" =~ ^https://[^@]+@[^/]+\.ingest\.de\.sentry\.io/[0-9]+$ ]]; }

# reopen ADR "why" says which decision no longer holds.
reopen() {
  printf '\n  %s%s✗ %s reopens:%s %s\n' "$BOLD" "$YELLOW" "$1" "$RESET" "$2"
}
