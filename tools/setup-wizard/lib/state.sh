# shellcheck shell=bash
# Only non-secret values are kept between runs: ids, names, addresses and the result of every check.

STATE_FILE="${AMBER_ROW_SETUP_STATE:-${XDG_STATE_HOME:-$HOME/.local/state}/amber-row/setup.env}"
CHECKS_FILE="${STATE_FILE%.env}-checks.tsv"
ENV_FILE="$STATE_FILE"
mkdir -p "$(dirname "$STATE_FILE")"

SECTIONS=(repository production claude previews backups sentry later)
declare -gA SECTION_TITLE=() SECTION_STAGES=() SECTION_COMMANDS=()
declare -gA SECTION_TICKET=(
  [repository]="#61 Owner setup: repository settings"
  [production]="#62 Owner setup: production hosting and first deploy"
  [claude]="#63 Owner setup: Claude key and first Autofill eval"
  [previews]="#64 Owner setup: PR previews"
  [backups]="#65 Owner setup: backups and restore rehearsal"
  [sentry]="#66 Owner setup: Sentry"
)

# register_section NAME "Title" STAGES COMMAND... describes a section for the entry script.
register_section() {
  SECTION_TITLE[$1]=$2
  SECTION_STAGES[$1]=$3
  SECTION_COMMANDS[$1]="${*:4}"
}

remember() { write_env "$1" "$2" >/dev/null; }

recall() { _existing "$1"; }

finish_section() { remember "SECTION_${1}_FINISHED" "$(date -u +%Y-%m-%dT%H:%M:%SZ)"; }

section_finished() { [[ -n "$(recall "SECTION_${1}_FINISHED" || true)" ]]; }

# record_check SECTION "Check" pass|fail|pending "Detail" keeps the latest result of each check.
record_check() {
  local section="$1" check="$2" result="$3" detail="$4" tmp
  tmp=$(mktemp)
  [[ -f "$CHECKS_FILE" ]] && awk -F'\t' -v s="$section" -v c="$check" '!($1 == s && $2 == c)' "$CHECKS_FILE" > "$tmp"
  printf '%s\t%s\t%s\t%s\t%s\n' "$section" "$check" "$result" "$detail" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >> "$tmp"
  mv "$tmp" "$CHECKS_FILE"
  chmod 600 "$CHECKS_FILE"
  case "$result" in
    pass) printf '  %s✓ %s%s: %s\n' "$GREEN" "$check" "$RESET" "$detail" ;;
    pending) note "… $check: $detail" ;;
    *) warn "$check failed: $detail" ;;
  esac
}

_checks_of() {
  [[ -f "$CHECKS_FILE" ]] || return 0
  awk -F'\t' -v s="$1" '$1 == s' "$CHECKS_FILE"
}

check_result() {
  _checks_of "$1" | awk -F'\t' -v c="$2" '$2 == c { print $3 }'
}

section_passed() {
  section_finished "$1" && ! _checks_of "$1" | awk -F'\t' '$3 != "pass"' | grep -q .
}

check_table() {
  printf '| Check | Result | Detail |\n| --- | --- | --- |\n'
  _checks_of "$1" | awk -F'\t' '{ printf "| %s | %s | %s |\n", $2, $3, $4 }'
}

# ADR-0021's checks that need time belong to #62 too.
declare -gA SECTION_ALSO_NEEDS=([production]=later)

closable_tickets() {
  local section
  for section in "${SECTIONS[@]}"; do
    if [[ -n "${SECTION_TICKET[$section]:-}" ]] && section_passed "$section" &&
      { [[ -z "${SECTION_ALSO_NEEDS[$section]:-}" ]] || section_passed "${SECTION_ALSO_NEEDS[$section]}"; }; then
      printf '%s\n' "${SECTION_TICKET[$section]}"
    fi
  done
}
