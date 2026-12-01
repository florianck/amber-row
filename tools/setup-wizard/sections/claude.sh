# shellcheck shell=bash
# Owner ticket #63: the Claude key, the first Autofill eval and the Autofill Budget.

register_section claude "Claude key and first Autofill eval" 7 gh jq node npx
CLAUDE_OWNS=(Anthropic__ApiKey Anthropic__Model)
HANDLED_SETTINGS+=("${CLAUDE_OWNS[@]}")
DEFAULT_CLAUDE_MODEL=claude-sonnet-5-5
EVAL_CASES_WANTED=10
AUTOFILL_BUDGET_EUROS=10

autofill_budget_for() {
  awk -v cents="$1" -v euros="$AUTOFILL_BUDGET_EUROS" 'BEGIN { printf "%d\n", euros * 100 / cents }'
}

eval_cases() {
  { github "contents/eval/autofill?ref=main" 2>/dev/null || echo '[]'; } | jq '
    [.[].name] as $names
    | [$names[] | select(endswith(".json")) | rtrimstr(".json")
       | select(. as $case | $names | any(. == "\($case).jpg" or . == "\($case).png" or . == "\($case).webp"))]
    | length'
}

section_claude() {
  stage "Claude Console: production workspace"
  ensure_github_login
  ensure_vercel_login
  say "Autofill runs on your Claude key (ADR-0003). Its workspace's spend limit is the backstop behind the Autofill Budget."
  open_url "https://console.anthropic.com/settings/workspaces"
  step "Create workspace → name amber-row-production."
  step "Open it → Limits → set a monthly spend limit, e.g. €15."
  step "API keys → Create key in workspace amber-row-production → name amber-row-production → copy."
  ask_secret_into "Paste the production Claude key:" "put_vercel_secret production Anthropic__ApiKey"
  ask_with_default CLAUDE_MODEL "$DEFAULT_CLAUDE_MODEL" "Claude Sonnet model id:"
  put_vercel_value production Anthropic__Model "$CLAUDE_MODEL"
  if confirm "Is the monthly spend limit of amber-row-production set?"; then
    record_check claude "Spend limit on the production workspace" pass "confirmed by the owner"
  else
    record_check claude "Spend limit on the production workspace" fail "not set"
  fi

  stage "Claude Console: eval workspace"
  say "The eval gets its own workspace and key, so its spend never counts against the Autofill Budget (ADR-0020)."
  open_url "https://console.anthropic.com/settings/workspaces"
  step "Create workspace → name amber-row-eval → API keys → Create key in it → copy."
  ask_secret_into "Paste the eval Claude key:" "put_github_secret repository AUTOFILL_EVAL_ANTHROPIC_API_KEY"

  stage "Eval photos"
  _claude_eval_photos

  stage "First Autofill eval"
  _claude_eval

  stage "Autofill Budget"
  _claude_budget

  stage "Redeploy and one real Autofill"
  vercel_names production | require_settings claude "$PRODUCTION_SETTINGS" vercel-production "${CLAUDE_OWNS[@]}"
  redeploy_production
  say "Add a Bottle on production with a photo of its label and let Autofill fill it in."
  open_url "$(recall PUBLIC_BASE_URL)"
  if confirm "Did Autofill fill in the Bottle?"; then
    record_check claude "Autofill on production" pass "confirmed by the owner"
  else
    record_check claude "Autofill on production" fail "Autofill did not work on production"
  fi

  stage "Verification"
  finish_section claude
  post_checks claude 63
}

_claude_eval_photos() {
  local cases
  while cases=$(eval_cases) && ((cases < EVAL_CASES_WANTED)); do
    say "main has $cases eval cases; about $EVAL_CASES_WANTED of your own Bottles are wanted."
    step "Photograph each whole Bottle with its label readable."
    step "Add eval/autofill/<name>.jpg (or .png, .webp) with eval/autofill/<name>.json holding its expected fields."
    step "Merge them through a pull request, then continue."
    confirm "Check again?" || break
  done
  if ((cases >= EVAL_CASES_WANTED)); then
    record_check claude "Eval photos" pass "$cases cases on main"
  else
    record_check claude "Eval photos" fail "$cases cases on main, $EVAL_CASES_WANTED wanted"
  fi
}

_claude_eval() {
  local run
  run=$(dispatch_workflow autofill-eval.yml "model=$(recall CLAUDE_MODEL)")
  if wait_for_run "$run"; then
    record_check claude "Autofill eval" pass "per-field results: https://github.com/$REPOSITORY/actions/runs/$run"
  else
    record_check claude "Autofill eval" fail "run $run failed"
    return 0
  fi
  say "The run's summary lists per field: match, 'Ergänzt' or 'Nicht erkannt'. Copy it into a comment on #63."
  open_url "https://github.com/$REPOSITORY/actions/runs/$run"
  if ! confirm "Are the results good enough?"; then
    jq -n --arg run "https://github.com/$REPOSITORY/actions/runs/$run" '{
      title: "Improve the Autofill prompt after the first eval",
      body: "The first Autofill eval (\($run)) was not good enough. Each prompt change re-runs the eval before approval (ADR-0020).",
      labels: ["needs-triage"]
    }' | github issues --method POST --input - | jq -r '"  filed " + .html_url'
  fi
}

_claude_budget() {
  say "The Autofill Budget caps all Owners' Autofills per month. It starts at $DEFAULT_AUTOFILL_BUDGET."
  say "Read the eval's cost in the Console (Usage, workspace amber-row-eval) and divide it by the eval's photos."
  open_url "https://console.anthropic.com/usage"
  ask AUTOFILL_CENTS_PER_CALL "Cost of one Autofill in euro cents (Enter keeps the Budget at $DEFAULT_AUTOFILL_BUDGET):" || true
  if [[ "${AUTOFILL_CENTS_PER_CALL:-}" =~ ^[0-9]+([.][0-9]+)?$ ]] && awk -v c="$AUTOFILL_CENTS_PER_CALL" 'BEGIN { exit !(c > 0) }'; then
    remember AUTOFILL_CENTS_PER_CALL "$AUTOFILL_CENTS_PER_CALL"
    put_vercel_value production Autofill__Budget "$(autofill_budget_for "$AUTOFILL_CENTS_PER_CALL")"
    record_check claude "Autofill Budget about €$AUTOFILL_BUDGET_EUROS" pass "$(autofill_budget_for "$AUTOFILL_CENTS_PER_CALL") Autofills at $AUTOFILL_CENTS_PER_CALL ct"
  else
    record_check claude "Autofill Budget about €$AUTOFILL_BUDGET_EUROS" pending "still $DEFAULT_AUTOFILL_BUDGET; set it once the cost per Autofill is known"
  fi
}
