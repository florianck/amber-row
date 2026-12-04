# shellcheck shell=bash

NEON_API_URL="${NEON_API_URL:-https://console.neon.tech/api/v2}"
NEON_REGION="aws-eu-central-1"

# neon_api METHOD PATH [JSON] calls the Neon API with $NEON_API_KEY, which reaches curl on stdin only.
neon_api() {
  local method="$1" path="$2" body="${3:-}" answer data=()
  [[ -n "$body" ]] && data=(--header "Content-Type: application/json" --data "$body")
  if ! answer=$(printf 'header = "Authorization: Bearer %s"\n' "$NEON_API_KEY" |
    curl --config - --silent --show-error --fail-with-body --request "$method" "${data[@]}" "$NEON_API_URL$path"); then
    printf 'Neon API %s %s failed: %s\n' "$method" "$path" "$answer" >&2
    return 1
  fi
  printf '%s\n' "$answer"
}

# neon_org_id prints the Neon organization new projects go into, asking when the account has more than one.
# Neon accounts now belong to an organization, and creating a project without one fails with "org_id is required".
neon_org_id() {
  local orgs count choice
  if choice=$(recall NEON_ORG_ID) && [[ -n "$choice" ]]; then printf '%s\n' "$choice"; return 0; fi
  orgs=$(neon_api GET /users/me/organizations | jq -c '.organizations // []') || return 1
  count=$(jq length <<<"$orgs")
  if (( count == 0 )); then
    printf 'The Neon account belongs to no organization. Create one in the Neon Console, then run the wizard again.\n' >&2
    return 1
  fi
  if (( count == 1 )); then
    choice=$(jq -r '.[0].id' <<<"$orgs")
  else
    say "The Neon account belongs to $count organizations:" >&2
    jq -r 'to_entries[] | "    \(.key + 1). \(.value.name) (\(.value.id))"' <<<"$orgs" >&2
    while :; do
      ask NEON_ORG_NUMBER "Which one gets the project? Number:" >&2 || return 1
      [[ "$NEON_ORG_NUMBER" =~ ^[0-9]+$ ]] && (( NEON_ORG_NUMBER >= 1 && NEON_ORG_NUMBER <= count )) && break
    done
    choice=$(jq -r --argjson i "$((NEON_ORG_NUMBER - 1))" '.[$i].id' <<<"$orgs")
  fi
  remember NEON_ORG_ID "$choice"
  printf '%s\n' "$choice"
}

# neonctl lists come as an array, or as an object holding the array under KEY.
neon_items() { jq --arg key "$1" 'if type == "array" then . else .[$key] end'; }

# neon_connection_string BRANCH [--pooled] prints the Npgsql connection string of the app's database and role on BRANCH.
neon_connection_string() {
  neonctl connection-string "$1" --project-id "$(recall NEON_PROJECT_ID)" --database-name "$(recall NEON_DATABASE_NAME)" \
    --role-name "$(recall NEON_ROLE_NAME)" "${@:2}" | npgsql_from_uri
}

# preview_name host|branch|origins PREFIX PULL_REQUEST names a preview's parts as the preview workflow does.
preview_name() {
  node --input-type=module --eval '
    import { previewBranchName, previewHost, previewOrigins } from "'"$REPOSITORY_ROOT"'/tools/deploy/src/preview.ts";
    const [kind, prefix, pullRequest] = process.argv.slice(1);
    const names = { host: () => previewHost(prefix, Number(pullRequest)), branch: () => previewBranchName(Number(pullRequest)), origins: () => previewOrigins(prefix) };
    console.log(names[kind]());
  ' "$@"
}

# npgsql_from_uri < postgresql://user:password@host/database?options prints the Npgsql form, as the preview workflow does.
npgsql_from_uri() {
  node --input-type=module --eval '
    import { readFileSync } from "node:fs";
    import { npgsqlConnectionString } from "'"$REPOSITORY_ROOT"'/tools/deploy/src/postgresConnection.ts";
    process.stdout.write(npgsqlConnectionString(readFileSync(0, "utf8").trim()));
  '
}

cors_configuration() {
  local origin
  printf '<CORSConfiguration><CORSRule>'
  for origin in "$@"; do printf '<AllowedOrigin>%s</AllowedOrigin>' "$origin"; done
  printf '<AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader>'
  printf '<MaxAgeSeconds>86400</MaxAgeSeconds></CORSRule></CORSConfiguration>'
}

# put_bucket_cors ENDPOINT BUCKET REGION ORIGIN... < "access key\nsecret key"
put_bucket_cors() {
  local endpoint="$1" bucket="$2" region="$3" access_key secret_key body answer
  shift 3
  read -r access_key
  read -r secret_key || true
  body=$(cors_configuration "$@")
  if ! answer=$(printf 'user = "%s:%s"\n' "$access_key" "$secret_key" |
    curl --config - --silent --show-error --fail-with-body --request PUT \
      --aws-sigv4 "aws:amz:$region:s3" \
      --header "Content-MD5: $(printf '%s' "$body" | openssl dgst -md5 -binary | base64)" \
      --header "x-amz-content-sha256: $(printf '%s' "$body" | openssl dgst -sha256 -r | cut -d' ' -f1)" \
      --header "Content-Type: application/xml" \
      --data "$body" "${endpoint%/}/$bucket?cors"); then
    printf 'Setting CORS on the bucket %s failed: %s\n' "$bucket" "$answer" >&2
    return 1
  fi
}

# cors_allows URL ORIGIN sends the browser's preflight for a GET from ORIGIN.
cors_allows() {
  curl --silent --show-error --output /dev/null --dump-header - --request OPTIONS \
    --header "Origin: $2" --header "Access-Control-Request-Method: GET" "$1" |
    tr -d '\r' | grep -qiE "^access-control-allow-origin: ($2|\*)\$"
}
