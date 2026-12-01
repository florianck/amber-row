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

function_region() {
  local id
  id=$(curl --silent --show-error --output /dev/null --dump-header - "${1%/}/api/status" | tr -d '\r' |
    awk -F': ' 'tolower($1) == "x-vercel-id" { print $2 }')
  region_of_vercel_id "$id"
}

seconds_to_answer() {
  curl --silent --show-error --output /dev/null --write-out '%{time_total}' "${1%/}/api/status"
}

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
