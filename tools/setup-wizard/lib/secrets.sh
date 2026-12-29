# shellcheck shell=bash
# Secret values only ever travel on stdin: never as an argument, never into the state file, never to the screen.

_scope_flags() {
  [[ "$1" == "repository" ]] || printf '%s\n' --env "$1"
}

put_github_secret() {
  local scope="$1" name="$2" flags
  mapfile -t flags < <(_scope_flags "$scope")
  gh secret set "$name" "${flags[@]}" --repo "$REPOSITORY" >/dev/null
  printf '  %s✓ set%s GitHub secret %s (%s)\n' "$GREEN" "$RESET" "$name" "$scope"
}

put_github_variable() {
  local scope="$1" name="$2" value="$3" flags
  mapfile -t flags < <(_scope_flags "$scope")
  gh variable set "$name" "${flags[@]}" --body "$value" --repo "$REPOSITORY" >/dev/null
  printf '  %s✓ set%s GitHub variable %s=%s (%s)\n' "$GREEN" "$RESET" "$name" "$value" "$scope"
}

_put_vercel() {
  local target="$1" name="$2" kind="$3" value answer
  # The CLI takes stdin as the value only if it is there at once; a value that is still being made (neonctl) sends it
  # to its prompt. So the whole value is read first.
  value=$(cat)
  if [[ -z "$value" ]]; then
    printf 'Setting the Vercel %s variable %s failed: there is no value to set.\n' "$target" "$name" >&2
    return 1
  fi
  # The CLI can answer with an action_required JSON instead of setting the variable, so look it up afterwards.
  if ! answer=$(printf '%s' "$value" | vercel env add "$name" --environment "$target" --force --yes "$kind" 2>&1) ||
    ! vercel_has "$target" "$name"; then
    printf 'Setting the Vercel %s variable %s failed:\n%s\n' "$target" "$name" "$answer" >&2
    return 1
  fi
  printf '  %s✓ set%s Vercel %s variable %s\n' "$GREEN" "$RESET" "$target" "$name"
}

put_vercel_secret() { _put_vercel "$1" "$2" --sensitive; }

put_vercel_value() { printf '%s' "$3" | _put_vercel "$1" "$2" --no-sensitive; }

vercel_names() {
  vercel env ls --environment "$1" --json | jq -r '.envs[].key'
}

github_names() {
  local base="repos/$REPOSITORY/actions"
  [[ "$1" == "repository" ]] || base="repos/$REPOSITORY/environments/$1"
  { gh api "$base/secrets?per_page=100" 2>/dev/null || true; } | jq -r '.secrets[]?.name'
  { gh api "$base/variables?per_page=100" 2>/dev/null || true; } | jq -r '.variables[]?.name'
}

# grep -q exits at the first match; under pipefail the listing it stops with SIGPIPE would then count as "not found".
_lists() { grep -xF -- "$1" >/dev/null; }

github_has() { github_names "$1" | _lists "$2"; }

vercel_has() { vercel_names "$1" | _lists "$2"; }

# ask_secret_into "Prompt" "sink command"... reads a secret hidden and pipes it into every sink.
ask_secret_into() {
  local prompt="$1" pasted="" sink
  shift
  while [[ -z "$pasted" ]]; do
    ask_secret pasted "$prompt"
  done
  for sink in "$@"; do
    printf '%s' "$pasted" | eval "$sink"
  done
  pasted=""
}
