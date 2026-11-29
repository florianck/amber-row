import { findBanned, type Ban } from "./lineMatches.ts";
import type { Rule } from "./repoFile.ts";

const markers: Ban = {
  rule: "banned-marker",
  pattern: /\b(?:TODO|FIXME|HACK|XXX)\b/,
  message: "has a TODO/FIXME/HACK/XXX marker. Finish the work now, or open a GitHub issue for it and remove the marker.",
  appliesTo: () => true,
};

export const bannedMarkers: Rule = (file) => findBanned(file, [markers]);
