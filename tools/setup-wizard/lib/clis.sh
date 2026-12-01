# shellcheck shell=bash
# The wizard runs the Vercel and Neon CLIs at the versions whose --help is recorded in tools/deploy/tests/cli-help.

VERCEL_CLI_VERSION=$(awk '$1 == "VERCEL_CLI_VERSION:" { print $2; exit }' "$REPOSITORY_ROOT/.github/workflows/preview.yml")
NEONCTL_VERSION=9.10.1

vercel() { npx --yes "vercel@$VERCEL_CLI_VERSION" "$@"; }

neonctl() { npx --yes "neonctl@$NEONCTL_VERSION" "$@"; }
