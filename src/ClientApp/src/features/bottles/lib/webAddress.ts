const wordsAtEachEnd = 3;

// The dash is part of the text fragment's own syntax, which encodeURIComponent leaves alone.
const encoded = (text: string) => encodeURIComponent(text).replaceAll("-", "%2D");

function fragmentOf(quote: string): string {
  const words = quote.trim().split(/\s+/u);
  if (words.length <= 2 * wordsAtEachEnd) {
    return encoded(words.join(" "));
  }
  return [words.slice(0, wordsAtEachEnd), words.slice(-wordsAtEachEnd)].map((end) => encoded(end.join(" "))).join(",");
}

export interface WebAddress {
  host: string | null;
  link: string | null;
}

export function webAddress(url: string, quote: string): WebAddress {
  const parsed = URL.parse(url);
  const host = parsed === null || parsed.host === "" ? null : parsed.host.replace(/^www\./u, "");
  if (parsed?.protocol !== "https:") {
    return { host, link: null };
  }
  const anchor = parsed.href.includes("#") ? "" : "#";
  return { host, link: `${parsed.href}${anchor}:~:text=${fragmentOf(quote)}` };
}
