# shellcheck shell=bash
# Owner ticket #65: the age key pair, the first nightly backup and a restore rehearsal on Neon (ADR-0016).

register_section backups "Backups and restore rehearsal" 5 gh jq age age-keygen neonctl docker npm
BACKUPS_OWNS=(BACKUP_AGE_RECIPIENT)
HANDLED_SETTINGS+=("${BACKUPS_OWNS[@]}")
BACKUP_RETENTION_DAYS=30
RUNBOOK="docs/runbooks/restore-a-backup.md"

section_backups() {
  stage "age key pair"
  ensure_github_login
  ensure_neon_api_key
  _backups_key_pair

  stage "Database connection for the backup"
  if github_names production | grep -qxF NEON_DIRECT_CONNECTION_STRING; then
    record_check backups "Backup database connection" pass "NEON_DIRECT_CONNECTION_STRING is set in production"
  else
    record_check backups "Backup database connection" fail "NEON_DIRECT_CONNECTION_STRING is missing; run the production section"
    return 1
  fi

  stage "First backup"
  _backups_first_backup

  stage "Restore rehearsal on a fresh Neon branch"
  _backups_restore_rehearsal

  stage "Verification"
  finish_section backups
  post_checks backups 65
}

_backups_key_pair() {
  say "Backups are encrypted to your age public key. The private key never goes into GitHub:"
  say "keep it offline, e.g. on a USB stick and in your password manager."
  ask_with_default AGE_KEY_FILE "$HOME/amber-row-backup.agekey" "Where should the private key file go?"
  if [[ -f "$AGE_KEY_FILE" ]]; then
    note "Using the existing key in $AGE_KEY_FILE."
  else
    (umask 077 && age-keygen -o "$AGE_KEY_FILE" 2>/dev/null)
    say "Created $AGE_KEY_FILE. Copy it offline now; without it no backup can ever be restored."
    pause "Copied?"
  fi
  put_github_variable repository BACKUP_AGE_RECIPIENT "$(age-keygen -y "$AGE_KEY_FILE")"
}

_backups_first_backup() {
  local run days
  run=$(dispatch_workflow backup.yml)
  if ! wait_for_run "$run"; then
    record_check backups "Backup run" fail "run $run"
    return 1
  fi
  remember BACKUP_RUN "$run"
  days=$(artifact_retention_days "$run" database-backup)
  if [[ "$days" == "$BACKUP_RETENTION_DAYS" ]]; then
    record_check backups "Backup run" pass "run $run, artifact database-backup kept $days days"
  else
    record_check backups "Backup run" fail "run $run, artifact database-backup kept ${days:-no} days, not $BACKUP_RETENTION_DAYS"
  fi
}

# The rehearsal runs the commands of the runbook, so a real recovery repeats what already worked once.
_backups_restore_rehearsal() {
  local project production database role branch restored current
  project=$(recall NEON_PROJECT_ID)
  production=$(recall NEON_PRODUCTION_BRANCH)
  database=$(recall NEON_DATABASE_NAME)
  role=$(recall NEON_ROLE_NAME)
  branch="restore-$(date +%Y-%m-%d)"
  say "Following $RUNBOOK on the Neon branch $branch."
  (cd "$REPOSITORY_ROOT" && npm ci --silent)
  neonctl branches create --project-id "$project" --name "$branch" >/dev/null
  neonctl databases delete "$database" --project-id "$project" --branch "$branch" >/dev/null
  neonctl databases create --project-id "$project" --name "$database" --owner-name "$role" --branch "$branch" >/dev/null
  restored=$(
    DATABASE_CONNECTION_STRING="$(neonctl connection-string "$branch" --project-id "$project" --database-name "$database" --role-name "$role")" &&
      export DATABASE_CONNECTION_STRING &&
      cd "$REPOSITORY_ROOT" && npm run --silent backup -- restore --run "$(recall BACKUP_RUN)" --identity "$(recall AGE_KEY_FILE)"
  )
  current=$(
    DATABASE_CONNECTION_STRING="$(neonctl connection-string "$production" --project-id "$project" --database-name "$database" --role-name "$role")" &&
      export DATABASE_CONNECTION_STRING &&
      cd "$REPOSITORY_ROOT" && npm run --silent backup -- row-counts
  )
  say "Row counts, restored | production:"
  paste <(printf '%s\n' "$restored") <(printf '%s\n' "$current") | sed 's/^/    /'
  if confirm "Do they match, apart from rows written after the backup?"; then
    record_check backups "Restore rehearsal" pass "restored into $branch; row counts checked"
  else
    record_check backups "Restore rehearsal" fail "row counts differ"
  fi
  neonctl branches delete "$branch" --project-id "$project" >/dev/null
  if neonctl branches list --project-id "$project" --output json | jq -e --arg b "$branch" '(if type == "array" then . else .branches end) | any(.name == $b)' >/dev/null; then
    record_check backups "Rehearsal branch deleted" fail "$branch still exists"
  else
    record_check backups "Rehearsal branch deleted" pass "$branch deleted"
  fi
}
