const plain = (text) =>
  text
    .normalize("NFKC")
    .replaceAll(/\]\([^)]*\)/g, " ")
    .replaceAll(/[“”„«»"'’‘`´]/g, "")
    .replaceAll(/[‐-―−]/g, "-")
    .replaceAll(/[*_#|[\]\\>]/g, " ")
    .replaceAll(/\s+/g, " ")
    .toLowerCase()
    .trim();

const address = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/[#?].*$/, "").replace(/\/$/, "");

export const hostOf = (url) => address(url).split("/")[0];

const NUMBER_WORDS = { 3: "three|drei", 4: "four|vier", 5: "five|fünf", 6: "six|sechs", 7: "seven|sieben", 8: "eight|acht", 10: "ten|zehn", 12: "twelve|zwölf", 16: "sixteen|sechzehn" };

const showsNumber = (value, quote) => {
  const number = value.match(/\d+(?:[.,]\d+)?/)?.[0];
  if (!number) return true;
  const digits = number.replace(",", ".").replace(/\.0+$/, "").replace(".", "[.,]");
  return new RegExp(`(?<![\\d.,])${digits}(?:[.,]0+)?(?![.,]?\\d)`).test(quote) || (NUMBER_WORDS[number] !== undefined && new RegExp(NUMBER_WORDS[number], "i").test(quote));
};

// Why a piece of evidence does not hold, or null when its quote stands word for word on a page opened in this answer.
export const flawOf = (field, value, { url, quote }, pages) => {
  const page = pages.find((candidate) => !candidate.error && [candidate.url, candidate.finalUrl].some((known) => known && address(known) === address(url)));
  if (!page) return "page was not opened";
  const parts = plain(quote).split(/\s*(?:\.\.\.|…)\s*/).filter(Boolean);
  const text = plain(page.text);
  if (parts.length === 0 || !parts.every((part) => text.includes(part))) return "quote is not on the page";
  if (["ageStatement", "alcoholByVolume"].includes(field) && !showsNumber(value, quote)) return "quote does not show the number";
  return null;
};
