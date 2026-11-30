# shellcheck shell=bash
# Owner ticket #62: Vercel and Neon projects, the photo bucket, production settings and the first deploy.

register_section production "Production hosting and first deploy" 13 gh jq git curl openssl node vercel neonctl
PRODUCTION_OWNS=(
  VERCEL_TOKEN VERCEL_ORG_ID VERCEL_PROJECT_ID NEON_DIRECT_CONNECTION_STRING PUBLIC_BASE_URL
  PHOTO_STORE_SERVICE_URL PHOTO_STORE_BUCKET PHOTO_STORE_ACCESS_KEY PHOTO_STORE_SECRET_KEY
  PORT ConnectionStrings__AmberRow PhotoStore__ServiceUrl PhotoStore__Bucket PhotoStore__AccessKey PhotoStore__SecretKey
  PhotoStore__PublicBaseUrl PublicBaseUrl Autofill__Allowance Autofill__Budget Auth__BootstrapCode
)
HANDLED_SETTINGS+=("${PRODUCTION_OWNS[@]}")
DEFAULT_AUTOFILL_ALLOWANCE=30
DEFAULT_AUTOFILL_BUDGET=600

section_production() {
  stage "Vercel and Neon accounts"
  _production_accounts

  stage "Vercel project"
  _production_vercel_project

  stage "Neon project in Frankfurt"
  _production_neon_project

  stage "Photo bucket in Neon Object Storage"
  _production_photo_bucket

  stage "Database connection strings"
  _production_database_settings

  stage "GitHub environment 'production'"
  _production_github_environment

  stage "Vercel Production settings"
  _production_vercel_settings

  _production_deploy_stages
  finish_section production
  post_checks production 62
}

_production_accounts() {
  say "Both accounts are free and must never ask for a card (ADR-0002). Skip what you already have."
  open_url "https://vercel.com/signup"
  step "Sign up for Vercel on the Hobby plan."
  open_url "https://console.neon.tech/signup"
  step "Sign up for Neon on the Free plan."
  pause "Both accounts exist?"
  ensure_vercel_login
  ensure_neon_api_key
}

_production_vercel_project() {
  ask_with_default VERCEL_PROJECT_NAME amber-row "Vercel project name (it becomes https://<name>.vercel.app):"
  warn "Never rename or delete this project: the printed QR codes depend on its address (ADR-0014)."
  vercel project create "$VERCEL_PROJECT_NAME" >/dev/null 2>&1 || note "The project exists already."
  (cd "$REPOSITORY_ROOT" && vercel link --yes --project "$VERCEL_PROJECT_NAME" >/dev/null)
  VERCEL_ORG_ID=$(jq -r .orgId "$REPOSITORY_ROOT/.vercel/project.json")
  VERCEL_PROJECT_ID=$(jq -r .projectId "$REPOSITORY_ROOT/.vercel/project.json")
  remember VERCEL_ORG_ID "$VERCEL_ORG_ID"
  remember VERCEL_PROJECT_ID "$VERCEL_PROJECT_ID"
  export VERCEL_ORG_ID VERCEL_PROJECT_ID
  say "vercel.json already sets the container runtime, the fra1 region and no Git deploys."
  open_url "https://vercel.com/dashboard"
  step "Open the project → Settings → Domains and look up its production address."
  ask_with_default PUBLIC_BASE_URL "https://$VERCEL_PROJECT_NAME.vercel.app" "Production address:"
  local address
  address=$(recall PUBLIC_BASE_URL)
  remember PUBLIC_BASE_URL "${address%/}"
}

_production_neon_project() {
  local project region
  NEON_PROJECT_ID=$(recall NEON_PROJECT_ID || true)
  if [[ -z "$NEON_PROJECT_ID" ]]; then
    project=$(neonctl projects create --name "$(recall VERCEL_PROJECT_NAME)" --region-id "$NEON_REGION" --output json)
    NEON_PROJECT_ID=$(jq -r '.project.id // .id' <<<"$project")
    remember NEON_PROJECT_ID "$NEON_PROJECT_ID"
  fi
  region=$(neonctl projects get "$NEON_PROJECT_ID" --output json | jq -r '.project.region_id // .region_id')
  if [[ "$region" == "$NEON_REGION" ]]; then
    record_check production "Neon project in Frankfurt (ADR-0013)" pass "$NEON_PROJECT_ID in $region"
  else
    record_check production "Neon project in Frankfurt (ADR-0013)" fail "$NEON_PROJECT_ID in $region"
    reopen ADR-0013 "the Neon project is not in Frankfurt. Do not move it to the US; stop here."
    return 1
  fi
  local branches
  branches=$(neonctl branches list --project-id "$NEON_PROJECT_ID" --output json | jq 'if type == "array" then . else .branches end')
  remember NEON_PRODUCTION_BRANCH_ID "$(jq -r '.[] | select(.default) | .id' <<<"$branches")"
  remember NEON_PRODUCTION_BRANCH "$(jq -r '.[] | select(.default) | .name' <<<"$branches")"
  remember NEON_DATABASE_NAME amberrow
  remember NEON_ROLE_NAME neondb_owner
  neonctl databases create --project-id "$NEON_PROJECT_ID" --name amberrow --owner-name neondb_owner >/dev/null 2>&1 ||
    note "The database amberrow exists already."
}

_photo_origins() {
  local name
  name=$(recall VERCEL_PROJECT_NAME)
  printf '%s\n' "$(recall PUBLIC_BASE_URL)" "https://$name-*.vercel.app"
}

_production_photo_bucket() {
  local project branch storage endpoint region bucket credential origins
  project=$(recall NEON_PROJECT_ID)
  branch=$(recall NEON_PRODUCTION_BRANCH_ID)
  if ! storage=$(neon_api GET "/projects/$project/branches/$branch/storage"); then
    record_check production "Neon Object Storage in Frankfurt (ADR-0013)" fail "object storage is not offered for the project"
    reopen ADR-0013 "Neon Object Storage is not available for the Frankfurt project."
    return 1
  fi
  endpoint=$(jq -r .s3_endpoint <<<"$storage")
  region=$(jq -r .region <<<"$storage")
  remember PHOTO_STORE_ENDPOINT "${endpoint%/}"
  remember PHOTO_STORE_REGION "$region"
  ask_with_default PHOTO_STORE_BUCKET_NAME bottle-photos "Photo bucket name:"
  bucket="$PHOTO_STORE_BUCKET_NAME"
  if ! neon_api GET "/projects/$project/branches/$branch/buckets" | jq -e --arg b "$bucket" '.buckets[]? | select(.name == $b)' >/dev/null; then
    neon_api POST "/projects/$project/branches/$branch/buckets" "$(jq -nc --arg b "$bucket" '{ name: $b, access_level: "public_read" }')" >/dev/null
  fi
  put_github_variable production PHOTO_STORE_SERVICE_URL "${endpoint%/}"
  put_vercel_value production PhotoStore__ServiceUrl "${endpoint%/}"
  put_github_variable production PHOTO_STORE_BUCKET "$bucket"
  put_vercel_value production PhotoStore__Bucket "$bucket"
  put_vercel_value production PhotoStore__PublicBaseUrl "${endpoint%/}/$bucket"
  mapfile -t origins < <(_photo_origins)
  if vercel_names production | grep -qxF PhotoStore__SecretKey && cors_allows "${endpoint%/}/$bucket/cors-check" "${origins[0]}" &&
    ! confirm "The bucket keys are set already. Issue new ones?"; then
    return 0
  fi
  credential=$(neon_api POST "/projects/$project/branches/$branch/credentials" \
    '{"name":"amber-row-production","scopes":["storage:read","storage:write"],"principal_type":"user"}')
  jq -j .token_id <<<"$credential" | put_github_secret production PHOTO_STORE_ACCESS_KEY
  jq -j .token_id <<<"$credential" | put_vercel_secret production PhotoStore__AccessKey
  jq -j .s3_secret_access_key <<<"$credential" | put_github_secret production PHOTO_STORE_SECRET_KEY
  jq -j .s3_secret_access_key <<<"$credential" | put_vercel_secret production PhotoStore__SecretKey
  jq -r '.token_id, .s3_secret_access_key' <<<"$credential" | put_bucket_cors "$endpoint" "$bucket" "$region" "${origins[@]}"
  credential=""
  say "The bucket lets the PWA read photos with CORS from: ${origins[*]}"
}

_production_database_settings() {
  local project branch database role
  project=$(recall NEON_PROJECT_ID)
  branch=$(recall NEON_PRODUCTION_BRANCH)
  database=$(recall NEON_DATABASE_NAME)
  role=$(recall NEON_ROLE_NAME)
  neonctl connection-string "$branch" --project-id "$project" --database-name "$database" --role-name "$role" |
    npgsql_from_uri | put_github_secret production NEON_DIRECT_CONNECTION_STRING
  neonctl connection-string "$branch" --project-id "$project" --database-name "$database" --role-name "$role" --pooled |
    npgsql_from_uri | put_vercel_secret production ConnectionStrings__AmberRow
  say "Migrations, backups and the sweep use the direct endpoint; the app uses the pooled one."
}

_production_github_environment() {
  jq -n '{ deployment_branch_policy: { protected_branches: false, custom_branch_policies: true } }' |
    github environments/production --method PUT --input - >/dev/null
  github environments/production/deployment-branch-policies --method POST -f name=main -f type=branch >/dev/null 2>&1 || true
  say "The production environment accepts only main."
  put_github_variable production VERCEL_ORG_ID "$(recall VERCEL_ORG_ID)"
  put_github_variable production VERCEL_PROJECT_ID "$(recall VERCEL_PROJECT_ID)"
  put_github_variable production PUBLIC_BASE_URL "$(recall PUBLIC_BASE_URL)"
  if github_names production | grep -qxF VERCEL_TOKEN && ! confirm "VERCEL_TOKEN is set already. Replace it?"; then
    return 0
  fi
  open_url "https://vercel.com/account/settings/tokens"
  step "Create Token → name amber-row-deploy, scope your Hobby account, the longest expiry offered → Create → copy."
  note "When it expires, the deploy fails; create a new one and run this section again."
  ask_secret_into "Paste the Vercel token:" "put_github_secret production VERCEL_TOKEN"
}

_production_vercel_settings() {
  local public_base_url
  public_base_url=$(recall PUBLIC_BASE_URL)
  put_vercel_value production PORT 8080
  put_vercel_value production PublicBaseUrl "$public_base_url"
  put_vercel_value production Autofill__Allowance "$DEFAULT_AUTOFILL_ALLOWANCE"
  vercel_names production | grep -qxF Autofill__Budget || put_vercel_value production Autofill__Budget "$DEFAULT_AUTOFILL_BUDGET"
  note "Autofill Budget starts at $DEFAULT_AUTOFILL_BUDGET Autofills a month; the Claude section sets it to about €10 worth."
  if ! vercel_names production | grep -qxF Auth__BootstrapCode || confirm "The bootstrap code is set already. Replace it?"; then
    say "The bootstrap code registers the first Owner. Create a long random password in your password manager,"
    say "save it there as 'Amber Row bootstrap code', and paste it here. The wizard never shows or saves it."
    ask_secret_into "Paste the bootstrap code:" "put_vercel_secret production Auth__BootstrapCode"
  fi
  vercel_names production | require_settings production "$PRODUCTION_SETTINGS" vercel-production "${PRODUCTION_OWNS[@]}"
  { github_names production; github_names repository; } | require_settings production "$PRODUCTION_SETTINGS" github-environment-secret "${PRODUCTION_OWNS[@]}"
  { github_names production; github_names repository; } | require_settings production "$PRODUCTION_SETTINGS" github-environment-variable "${PRODUCTION_OWNS[@]}"
}

# shellcheck source=tools/setup-wizard/sections/production-deploy.sh
source "$(dirname "${BASH_SOURCE[0]}")/production-deploy.sh"
