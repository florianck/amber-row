#!/usr/bin/env bash
set -euo pipefail

base="${1:-origin/main}"
projects=("${@:2}")
if [ "${#projects[@]}" -eq 0 ]; then
  projects=(Domain Application)
fi
concurrency=()
if [ -n "${MUTATION_CONCURRENCY:-}" ]; then
  concurrency=(--concurrency "${MUTATION_CONCURRENCY}")
fi
root="$(git rev-parse --show-toplevel)"
cd "${root}"
merge_base="$(git merge-base "${base}" HEAD)"

for project in "${projects[@]}"; do
  directory="src/AmberRow.${project}"
  mapfile -t changed < <(
    {
      git diff --name-only --diff-filter=d "${merge_base}" -- "${directory}"
      git ls-files --others --exclude-standard -- "${directory}"
    } | grep -E '\.cs$' | sort -u
  )
  if [ "${#changed[@]}" -eq 0 ]; then
    echo "AmberRow.${project}: no C# changes since ${base}, nothing to mutate."
    continue
  fi

  mutate=()
  for file in "${changed[@]}"; do
    mutate+=(--mutate "**/${file#"${directory}/"}")
  done
  echo "AmberRow.${project}: mutating ${changed[*]}"
  (cd "${directory}" && dotnet stryker "${mutate[@]}" "${concurrency[@]}")
done
