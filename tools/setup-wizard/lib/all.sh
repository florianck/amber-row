# shellcheck shell=bash
WIZARD_LIBRARY="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPOSITORY_ROOT="$(cd "$WIZARD_LIBRARY/../../.." && pwd)"
REPOSITORY="${AMBER_ROW_REPOSITORY:-florianck/amber-row}"

# shellcheck source=tools/setup-wizard/lib/wizard.sh
source "$WIZARD_LIBRARY/wizard.sh"
# shellcheck source=tools/setup-wizard/lib/clis.sh
source "$WIZARD_LIBRARY/clis.sh"
# shellcheck source=tools/setup-wizard/lib/state.sh
source "$WIZARD_LIBRARY/state.sh"
# shellcheck source=tools/setup-wizard/lib/settings.sh
source "$WIZARD_LIBRARY/settings.sh"
# shellcheck source=tools/setup-wizard/lib/secrets.sh
source "$WIZARD_LIBRARY/secrets.sh"
# shellcheck source=tools/setup-wizard/lib/workflows.sh
source "$WIZARD_LIBRARY/workflows.sh"
# shellcheck source=tools/setup-wizard/lib/github.sh
source "$WIZARD_LIBRARY/github.sh"
# shellcheck source=tools/setup-wizard/lib/neon.sh
source "$WIZARD_LIBRARY/neon.sh"
# shellcheck source=tools/setup-wizard/lib/checks.sh
source "$WIZARD_LIBRARY/checks.sh"
# shellcheck source=tools/setup-wizard/lib/flow.sh
source "$WIZARD_LIBRARY/flow.sh"

load_sections() {
  # shellcheck source=tools/setup-wizard/sections/repository.sh
  source "$WIZARD_LIBRARY/../sections/repository.sh"
  # shellcheck source=tools/setup-wizard/sections/production.sh
  source "$WIZARD_LIBRARY/../sections/production.sh"
  # shellcheck source=tools/setup-wizard/sections/claude.sh
  source "$WIZARD_LIBRARY/../sections/claude.sh"
  # shellcheck source=tools/setup-wizard/sections/previews.sh
  source "$WIZARD_LIBRARY/../sections/previews.sh"
  # shellcheck source=tools/setup-wizard/sections/backups.sh
  source "$WIZARD_LIBRARY/../sections/backups.sh"
  # shellcheck source=tools/setup-wizard/sections/sentry.sh
  source "$WIZARD_LIBRARY/../sections/sentry.sh"
  # shellcheck source=tools/setup-wizard/sections/later.sh
  source "$WIZARD_LIBRARY/../sections/later.sh"
}
