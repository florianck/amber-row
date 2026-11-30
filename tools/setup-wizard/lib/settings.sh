# shellcheck shell=bash
# The settings lists of the deploy tooling (tools/deploy/*-settings.json) are the single source of what to set.

PRODUCTION_SETTINGS="$REPOSITORY_ROOT/tools/deploy/production-settings.json"
PREVIEW_SETTINGS="$REPOSITORY_ROOT/tools/deploy/preview-settings.json"
HANDLED_SETTINGS=()

settings_at() {
  jq -r --arg location "$2" '.settings[] | select(.location == $location) | .name' "$1"
}

# missing_settings FILE LOCATION < names already set
missing_settings() {
  local present
  present=$(cat)
  jq -r --arg location "$2" '.settings[] | select(.location == $location and (.optional | not)) | .name' "$1" |
    while read -r name; do
      grep -qxF "$name" <<<"$present" || printf '%s\n' "$name"
    done
}

unhandled_settings() {
  jq -r '.settings[].name, (.setPerDeployment // [])[]' "$1" | sort -u | while read -r name; do
    [[ " ${HANDLED_SETTINGS[*]} " == *" $name "* ]] || printf '%s\n' "$name"
  done
}
