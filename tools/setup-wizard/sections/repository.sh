# shellcheck shell=bash
# Owner ticket #61: repository settings.

register_section repository "Repository settings" 6 gh jq git node npm
SCHEDULED_WORKFLOWS=(.github/workflows/backup.yml .github/workflows/photo-sweep.yml .github/workflows/usage.yml)

_repository_settings() { gh api "repos/$REPOSITORY"; }

section_repository() {
  stage "GitHub sign-in"
  ensure_github_login
  pause

  stage "Visibility and merging"
  local visibility
  visibility=$(_repository_settings | jq -r .visibility)
  if [[ "$visibility" != "public" ]]; then
    warn "The repository is $visibility. Making it public shows its code and history to everyone."
    confirm "Make $REPOSITORY public now?" && gh api "repos/$REPOSITORY" --method PATCH -f visibility=public >/dev/null
  fi
  gh api "repos/$REPOSITORY" --method PATCH -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false \
    -F allow_update_branch=true -F delete_branch_on_merge=true >/dev/null
  say "Squash merge only, the 'Update branch' button and branch deletion after merge are set."
  say "Pull requests from collaborators only is not in GitHub's API, so set it by hand:"
  open_url "https://github.com/$REPOSITORY/settings"
  step "General → Pull Requests: if GitHub offers who may create pull requests, choose collaborators only."
  step "Without that option: Moderation options → Interaction limits → Limit to repository collaborators."
  note "Interaction limits end after at most six months; the wizard's verification then fails until renewed."
  pause "Done?"

  stage "Security features"
  jq -n '{ security_and_analysis: { secret_scanning: { status: "enabled" }, secret_scanning_push_protection: { status: "enabled" } } }' |
    gh api "repos/$REPOSITORY" --method PATCH --input - >/dev/null
  gh api "repos/$REPOSITORY/vulnerability-alerts" --method PUT >/dev/null || warn "Dependabot alerts could not be turned on."
  say "Secret scanning with push protection is on. A public repository has the dependency graph Dependency review needs."
  say "CodeQL runs from .github/workflows/codeql.yml. Install the Renovate app for this repository only:"
  open_url "https://github.com/apps/renovate"
  step "Install (or Configure) → Only select repositories → ${REPOSITORY#*/} → Install."
  pause "Done?"

  stage "Branch protection on main"
  local checks
  mapfile -t checks < <(required_checks)
  say "main will require these checks, an up-to-date branch and no approving review, so agents merge on green:"
  printf '    %s\n' "${checks[@]}"
  note "CODEOWNERS stays a notification: code owner reviews are not required."
  confirm "Protect main like this?" && protect_main "${checks[@]}"

  stage "E-mails for failed scheduled workflows"
  say "GitHub e-mails a failed scheduled run (nightly backup, daily photo sweep, daily usage check) only to the user who last changed"
  say "its cron line, and only if that user's notification settings send failed workflow runs by e-mail."
  open_url "https://github.com/settings/notifications"
  step "System → Actions: tick Email and 'Only notify for failed workflows'."
  pause "Done?"
  _repository_cron_changers

  stage "Verification"
  _repository_verify
  finish_section repository
  post_checks repository 61
}

_repository_cron_changers() {
  local workflow changer owner
  owner=$(me)
  git -C "$REPOSITORY_ROOT" fetch --quiet origin main
  for workflow in "${SCHEDULED_WORKFLOWS[@]}"; do
    changer=$(cron_changer "$workflow")
    if [[ "$changer" == "$owner" ]]; then
      record_check repository "Failure e-mails of $(basename "$workflow")" pass "$owner last changed its cron line"
    else
      record_check repository "Failure e-mails of $(basename "$workflow")" fail "${changer:-an unknown user} last changed its cron line, not $owner"
      step "Change the cron line of $workflow yourself (e.g. move the minute by one) in a pull request and merge it."
    fi
  done
}

_repository_verify() {
  local settings protection checks missing=()
  settings=$(_repository_settings)
  if jq -e '.visibility == "public" and .allow_squash_merge and (.allow_merge_commit | not) and (.allow_rebase_merge | not) and .allow_update_branch' \
    <<<"$settings" >/dev/null; then
    record_check repository "Public, squash merge only" pass "visibility public, squash merge only, update branch on"
  else
    record_check repository "Public, squash merge only" fail "$(jq -c '{visibility, allow_squash_merge, allow_merge_commit, allow_rebase_merge, allow_update_branch}' <<<"$settings")"
  fi
  if jq -e '.security_and_analysis.secret_scanning.status == "enabled" and .security_and_analysis.secret_scanning_push_protection.status == "enabled"' \
    <<<"$settings" >/dev/null; then
    record_check repository "Secret scanning with push protection" pass "enabled"
  else
    record_check repository "Secret scanning with push protection" fail "not enabled"
  fi
  if github dependency-graph/sbom >/dev/null 2>&1; then
    record_check repository "Dependency graph for Dependency review" pass "the SBOM endpoint answers"
  else
    record_check repository "Dependency graph for Dependency review" fail "the dependency graph is off"
  fi
  if [[ "$(github "code-scanning/analyses?per_page=1" 2>/dev/null | jq 'length' || echo 0)" -gt 0 ]]; then
    record_check repository "CodeQL" pass "analyses are uploaded"
  else
    record_check repository "CodeQL" pending "no analysis yet; re-run this section after the next CI run on main"
  fi
  if [[ "$(github "issues?creator=renovate%5Bbot%5D&state=all&per_page=1" | jq 'length')" -gt 0 ]]; then
    record_check repository "Renovate" pass "Renovate has opened its Dependency Dashboard"
  else
    record_check repository "Renovate" pending "Renovate has not opened anything yet; re-run this section in an hour"
  fi
  protection=$(github branches/main/protection 2>/dev/null || echo '{}')
  mapfile -t checks < <(required_checks)
  for check in "${checks[@]}"; do
    jq -e --arg check "$check" '.required_status_checks.contexts | index($check)' <<<"$protection" >/dev/null || missing+=("$check")
  done
  if jq -e '.required_status_checks.strict and .required_pull_request_reviews.required_approving_review_count == 0' <<<"$protection" >/dev/null &&
    ((${#missing[@]} == 0)); then
    record_check repository "Branch protection on main" pass "${#checks[@]} checks required, up to date, no approving review"
  else
    record_check repository "Branch protection on main" fail "not required: ${missing[*]:-none}; or not strict / reviews required"
  fi
  if confirm "Can only collaborators open pull requests now?"; then
    record_check repository "Pull requests from collaborators only" pass "confirmed by the owner"
  else
    record_check repository "Pull requests from collaborators only" fail "not set"
  fi
  if confirm "Do your GitHub notification settings e-mail failed workflow runs?"; then
    record_check repository "Failed workflow e-mails" pass "confirmed by the owner"
  else
    record_check repository "Failed workflow e-mails" fail "not set"
  fi
}
