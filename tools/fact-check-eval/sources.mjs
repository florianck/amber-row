// Who may say what: the kind of statement decides, not the site it stands on.
export const BLOCKED = ["ebay.de", "ebay.com", "ebay.co.uk", "amazon.de", "amazon.com", "amazon.co.uk", "amazon.es", "wine-searcher.com", "pinterest.com", "facebook.com", "instagram.com", "tiktok.com", "youtube.com", "reddit.com", "quora.com", "finewineandgoodspirits.com", "vineshop24.de"];

const HINTS = ["whiskybase.com", "whisky.de", "masterofmalt.com", "thewhiskyexchange.com", "rum-x.com"];

const TASTE = ["nose", "palate", "finish"];

export const KINDS = ["producer", "catalogue", "editorial", "reader", "community", "second-hand", "unclear"];

export const address = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/[#?].*$/, "").replace(/\/$/, "");

export const hostOf = (url) => address(url).split("/")[0];

export const isOn = (url, sites) => sites.some((site) => hostOf(url) === site || hostOf(url).endsWith(`.${site}`));

export const isBlocked = (url) => isOn(url, BLOCKED);

export const hintsFirst = (urls) => [...urls].sort((a, b) => isOn(b, HINTS) - isOn(a, HINTS));

export const allows = (kind, field) => ["producer", "editorial"].includes(kind) || (kind === "catalogue" && !TASTE.includes(field));

export const plain = (text) =>
  text
    .normalize("NFKC")
    .replaceAll(/\]\([^)]*\)/g, " ")
    .replaceAll(/[“”„«»"'’‘`´]/g, "")
    .replaceAll(/[‐-―−]/g, "-")
    .replaceAll(/[*_#|[\]\\>]/g, " ")
    .replaceAll(/\s+/g, " ")
    .replaceAll(/ (?=[:;,.!?%])/g, "")
    .toLowerCase()
    .trim();

export const pageOf = (url, pages) => pages.find((page) => !page.error && [page.url, page.finalUrl].some((known) => known && address(known) === address(url)));

const firstTrue = (from, to, holds) => {
  let [low, high] = [from, to];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (holds(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
};

// Where a quote stands in the page's raw text, although both are compared without typography and markup.
const placeOf = (quote, text) => {
  const wanted = plain(quote.split(/\.\.\.|…/).find((part) => part.trim()) ?? "");
  if (!wanted || !plain(text).includes(wanted)) return null;
  const end = firstTrue(0, text.length, (at) => plain(text.slice(0, at)).includes(wanted));
  const start = firstTrue(0, end, (at) => !plain(text.slice(at, end)).includes(wanted)) - 1;
  return { start: Math.max(0, start), end };
};

const AROUND = 300;
const HEADING = /^(?:#{1,6}\s+\S.*|\*\*[^*]{2,80}\*\*:?)$/gm;
const READER_BEFORE = /scored this (?:whisky|whiskey|rum|gin|bottle|spirit)|scored this .{0,40}points|verified (?:purchase|buyer|customer)|verifizierter (?:kauf|käufer|kunde)|(?:kunden)?bewertung von .{1,40} (?:vom|am) \d|customer reviews?\b|kundenbewertungen|kundenrezension/gi;
const READER_AFTER = /^.{0,160}(?:found this (?:review )?helpful|fanden diese (?:bewertung|information|rezension) hilfreich)/is;

// A reader's header reaches up to the next heading, at most 1500 characters.
const saysReader = (text, { start, end }) => {
  const before = text.slice(Math.max(0, start - 1500), start);
  const header = [...before.matchAll(READER_BEFORE)].at(-1);
  const heading = [...before.matchAll(HEADING)].at(-1);
  return (header !== undefined && header.index >= (heading?.index ?? 0)) || READER_AFTER.test(text.slice(end, end + 300));
};

const readable = (text) => text.replaceAll(/\]\([^)]*\)/g, "]").replaceAll(/\s+/g, " ").trim();

// The words around a quote, its nearest heading, and whether a known pattern shows that a reader wrote it.
export const contextOf = (quote, text) => {
  const place = placeOf(quote, text);
  if (!place) return {};
  return {
    heading: readable([...text.slice(0, place.start).matchAll(HEADING)].at(-1)?.[0] ?? "").slice(0, 120),
    before: readable(text.slice(Math.max(0, place.start - AROUND), place.start)),
    after: readable(text.slice(place.end, place.end + AROUND)),
    byReader: saysReader(text, place),
  };
};
