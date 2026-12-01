#!/usr/bin/env bash
# Walks the owner through every setup step only a human can do (owner tickets #61 to #66).
# Usage: tools/setup-wizard/setup-wizard.sh [section...] | --list | --status

set -euo pipefail

if ((BASH_VERSINFO[0] < 4)); then
  printf 'The setup wizard needs bash 4 or newer (macOS: brew install bash).\n' >&2
  exit 1
fi

# shellcheck source=tools/setup-wizard/lib/all.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/all.sh"
load_sections

list_sections() {
  local section
  for section in "${SECTIONS[@]}"; do
    printf '%-11s %-4s %s\n' "$section" "$(cut -d' ' -f1 <<<"${SECTION_TICKET[$section]:-#62}")" "${SECTION_TITLE[$section]}"
  done
}

show_status() {
  local tickets
  printf '\n%sResults so far%s\n' "$BOLD" "$RESET"
  [[ -f "$CHECKS_FILE" ]] && awk -F'\t' '{ printf "  %-11s %-60s %-8s %s\n", $1, $2, $3, $4 }' "$CHECKS_FILE"
  tickets=$(closable_tickets)
  printf '\n%sOwner tickets you can close%s\n' "$BOLD" "$RESET"
  if [[ -n "$tickets" ]]; then
    printf '  %s\n' "$tickets" | sed 's/^  //; s/^/  /'
  else
    note "none yet"
  fi
  note "Results and remembered values (no secrets): $STATE_FILE"
}

main() {
  case "${1:-}" in
    --list) list_sections; return 0 ;;
    --status) show_status; return 0 ;;
    --help | -h) sed -n '2,3p' "${BASH_SOURCE[0]}"; list_sections; return 0 ;;
  esac
  local chosen=("$@") section commands=() list=() missing total=0
  ((${#chosen[@]})) || chosen=("${SECTIONS[@]}")
  for section in "${chosen[@]}"; do
    if [[ " ${SECTIONS[*]} " != *" $section "* ]]; then
      printf 'Unknown section: %s\n\n' "$section" >&2
      list_sections >&2
      return 2
    fi
    read -ra list <<<"${SECTION_COMMANDS[$section]}"
    commands+=("${list[@]}")
    total=$((total + SECTION_STAGES[$section]))
  done
  missing=$(missing_commands "${commands[@]}" | sort -u | tr '\n' ' ')
  if [[ -n "$missing" ]]; then
    printf 'Install first: %s\n' "${missing% }" >&2
    return 1
  fi
  [[ -d "$REPOSITORY_ROOT/node_modules/yaml" ]] || (cd "$REPOSITORY_ROOT" && npm ci --silent)
  start_wizard "Amber Row setup: ${chosen[*]}" "$total"
  for section in "${chosen[@]}"; do
    if (($# == 0)) && section_passed "$section"; then
      note "Skipping '$section': finished on $(recall "SECTION_${section}_FINISHED") with every check passed."
      _STAGE_INDEX=$((_STAGE_INDEX + SECTION_STAGES[$section]))
      continue
    fi
    CURRENT_SECTION=$section
    "section_$section"
  done
  CURRENT_SECTION=""
  show_status
}

CURRENT_SECTION=""
_stopped() {
  local status=$?
  if ((status != 0)) && [[ -n "$CURRENT_SECTION" ]]; then
    printf '\n'
    warn "Section '$CURRENT_SECTION' stopped. Everything done so far is kept; fix what it says and run: $0 $CURRENT_SECTION"
  fi
}
trap _stopped EXIT

main "$@"
