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

_url_decoded() { printf '%b' "${1//%/\\x}"; }

_npgsql_value() {
  if [[ "$1" =~ [\;=\"\'[:space:]] ]]; then
    printf '"%s"' "${1//\"/\"\"}"
  else
    printf '%s' "$1"
  fi
}

_npgsql_option() {
  local name="${1%%=*}" value="${1#*=}" word capitalised=""
  local -A keywords=([sslmode]="SSL Mode" [channel_binding]="Channel Binding")
  [[ -n "${keywords[$name]:-}" ]] || { printf 'The connection URI option %s has no Npgsql keyword here.\n' "$name" >&2; return 1; }
  IFS=- read -ra words <<<"$value"
  for word in "${words[@]}"; do capitalised+="${word^}"; done
  printf ';%s=%s' "${keywords[$name]}" "$capitalised"
}

# npgsql_from_uri < postgresql://user:password@host[:port]/database[?options] prints the Npgsql form.
npgsql_from_uri() {
  local uri pattern='^postgres(ql)?://([^:@/]+):([^@/]*)@([^:/?]+)(:([0-9]+))?/([^?]+)(\?(.*))?$' option options
  uri=$(cat)
  [[ "$uri" =~ $pattern ]] || { printf 'Not a PostgreSQL connection URI.\n' >&2; return 1; }
  local user="${BASH_REMATCH[2]}" password="${BASH_REMATCH[3]}" host="${BASH_REMATCH[4]}" port="${BASH_REMATCH[6]}"
  local database="${BASH_REMATCH[7]}" query="${BASH_REMATCH[9]}"
  printf 'Host=%s' "$host"
  [[ -z "$port" ]] || printf ';Port=%s' "$port"
  printf ';Database=%s' "$(_npgsql_value "$(_url_decoded "$database")")"
  printf ';Username=%s' "$(_npgsql_value "$(_url_decoded "$user")")"
  printf ';Password=%s' "$(_npgsql_value "$(_url_decoded "$password")")"
  IFS='&' read -ra options <<<"$query"
  for option in "${options[@]}"; do _npgsql_option "$option" || return 1; done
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
  local endpoint="$1" bucket="$2" region="$3" access_key secret_key body
  shift 3
  read -r access_key
  read -r secret_key || true
  body=$(cors_configuration "$@")
  printf 'user = "%s:%s"\n' "$access_key" "$secret_key" |
    curl --config - --silent --show-error --fail-with-body --request PUT \
      --aws-sigv4 "aws:amz:$region:s3" \
      --header "Content-MD5: $(printf '%s' "$body" | openssl dgst -md5 -binary | base64)" \
      --header "x-amz-content-sha256: $(printf '%s' "$body" | openssl dgst -sha256 -r | cut -d' ' -f1)" \
      --header "Content-Type: application/xml" \
      --data "$body" "${endpoint%/}/$bucket?cors" >/dev/null
}

# cors_allows URL ORIGIN sends the browser's preflight for a GET from ORIGIN.
cors_allows() {
  curl --silent --show-error --output /dev/null --dump-header - --request OPTIONS \
    --header "Origin: $2" --header "Access-Control-Request-Method: GET" "$1" |
    tr -d '\r' | grep -qiE "^access-control-allow-origin: ($2|\*)\$"
}
