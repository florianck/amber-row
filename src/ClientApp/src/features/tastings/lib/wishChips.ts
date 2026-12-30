// A chip's text counts as its own part of the wish, not as words inside a typed sentence.
const partOf = (chip: string) => new RegExp(`(?<=^|[.,;:!?]\\s*)${chip}(?=$|\\s*[.,;:!?])`, "u");

export function holdsChip(wish: string, chip: string): boolean {
  return partOf(chip).test(wish);
}

export function withChip(wish: string, chip: string): string {
  const typed = wish.trimEnd();
  if (typed === "") {
    return chip;
  }
  return `${typed}${/[.,;:!?]$/u.test(typed) ? " " : ", "}${chip}`;
}

export function withoutChip(wish: string, chip: string): string {
  const at = wish.search(partOf(chip));
  const before = wish.slice(0, at).replace(/,?\s*$/u, "");
  const after = wish.slice(at + chip.length);
  if (before === "") {
    return after.replace(/^\s*[.,;:!?]?\s*/u, "");
  }
  return `${before}${/[.,;:!?]$/u.test(before) ? after.replace(/^\s*,/u, "") : after}`;
}
