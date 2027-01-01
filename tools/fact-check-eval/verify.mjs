import { readFileSync } from "node:fs";
import { contextOf, hostOf, isBlocked, pageOf, plain } from "./sources.mjs";

const TRUSTED = Object.values(JSON.parse(readFileSync("eval/fact-check/trusted-sites.json", "utf8"))).flat();

const NUMBER_WORDS = { 3: "three|drei", 4: "four|vier", 5: "five|fünf", 6: "six|sechs", 7: "seven|sieben", 8: "eight|acht", 10: "ten|zehn", 12: "twelve|zwölf", 16: "sixteen|sechzehn" };

const showsNumber = (value, quote) => {
  const number = value.match(/\d+(?:[.,]\d+)?/)?.[0];
  if (!number) return true;
  const digits = number.replace(",", ".").replace(/\.0+$/, "").replace(".", "[.,]");
  return new RegExp(`(?<![\\d.,])${digits}(?:[.,]0+)?(?![.,]?\\d)`).test(quote) || (NUMBER_WORDS[number] !== undefined && new RegExp(NUMBER_WORDS[number], "i").test(quote));
};

// Host names spell umlauts either way: santis or saentis.
const spellings = (text) => [text, text.replaceAll(/[äöü]/gi, (umlaut) => `${umlaut.normalize("NFD")[0]}e`)];

const words = (text) =>
  text
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4 && !["distillery", "distillers", "destillerie", "whisky", "whiskey", "single", "malt", "cask", "original", "edition", "company", "grappa", "reserva", "gold", "black"].includes(word));

const standingOf = (url, producer, name) => {
  const host = hostOf(url);
  if (TRUSTED.some((site) => host === site || host.endsWith(`.${site}`))) return "trusted";
  if (host.endsWith("wikipedia.org")) return "encyclopedia";
  const domain = host.replaceAll("-", "").split(".").slice(0, -1).join("");
  return spellings(`${producer} ${name}`).some((text) => words(text).some((word) => domain.includes(word))) ? "producer" : "unknown";
};

const PLACES = ["producer", "country", "region"];

// What the hand-made list of sites would have said, to compare both rules on the same answers.
export const listWouldAccept = (field, url, { producer, name }) => {
  const standing = standingOf(url, producer, name);
  return standing === "encyclopedia" ? PLACES.includes(field) : standing !== "unknown";
};

// Why a piece of evidence does not hold, or null when its quote stands word for word on a page opened in this answer.
export const flawOf = (field, value, { url, quote }, pages) => {
  if (isBlocked(url) || (hostOf(url).endsWith("wikipedia.org") && !PLACES.includes(field))) return "site is not accepted";
  const page = pageOf(url, pages);
  if (!page) return "page was not opened";
  const parts = plain(quote).split(/\s*(?:\.\.\.|…)\s*/).filter(Boolean);
  const text = plain(page.text);
  if (parts.length === 0 || !parts.every((part) => text.includes(part))) return "quote is not on the page";
  if (["ageStatement", "alcoholByVolume"].includes(field) && !showsNumber(value, quote)) return "quote does not show the number";
  if (contextOf(quote, page.text).byReader) return "a reader wrote this";
  return null;
};
