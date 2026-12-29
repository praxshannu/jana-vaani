import crypto from "node:crypto";
import * as cheerio from "cheerio";
import { verifyNumbersAgainstEvidence } from "./numericGate.ts";

/**
 * Strictly allows only HTTPS URLs whose hostname is exactly `.gov.in`/`.nic.in`
 * or a subdomain ending in `.gov.in` or `.nic.in`.
 */
export function isAllowlistedGovUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  return (
    host === "gov.in" ||
    host.endsWith(".gov.in") ||
    host === "nic.in" ||
    host.endsWith(".nic.in")
  );
}

export function sha256Hex(content: string | Buffer): string {
  return crypto.createHash("sha256").update(content).digest("hex");
}

export interface ParsedFeedItem {
  title: string;
  url: string;
  publishedOn: string | null;
  text: string;
}

function normalizeDate(raw?: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export function parseRssItems(
  xml: string,
  baseUrl: string,
  limit = 5,
): ParsedFeedItem[] {
  const $ = cheerio.load(xml, { xmlMode: true });
  const items: ParsedFeedItem[] = [];

  $("item").each((_i, el) => {
    if (items.length >= limit) return false;
    const title = $(el).find("title").first().text().trim();
    const linkRaw = $(el).find("link").first().text().trim();
    const description = $(el).find("description").first().text().trim();
    const pubDate = $(el).find("pubDate").first().text().trim();

    if (!title || !linkRaw) return;
    let absUrl: string;
    try {
      absUrl = new URL(linkRaw, baseUrl).toString();
    } catch {
      return;
    }
    if (!isAllowlistedGovUrl(absUrl)) return;

    const cleanText = cheerio.load(description).text().replace(/\s+/g, " ").trim();
    items.push({
      title,
      url: absUrl,
      publishedOn: normalizeDate(pubDate),
      text: cleanText || title,
    });
  });

  return items;
}

export function parseHtmlDocumentItems(
  html: string,
  baseUrl: string,
  limit = 5,
): ParsedFeedItem[] {
  const $ = cheerio.load(html);
  const items: ParsedFeedItem[] = [];
  const seen = new Set<string>();

  $("article, .document-item, tr, li").each((_i, el) => {
    if (items.length >= limit) return false;
    const linkEl = $(el).find("a[href]").first();
    const href = linkEl.attr("href")?.trim();
    const title = linkEl.text().replace(/\s+/g, " ").trim();
    if (!href || title.length < 6) return;

    let absUrl: string;
    try {
      absUrl = new URL(href, baseUrl).toString();
    } catch {
      return;
    }
    if (!isAllowlistedGovUrl(absUrl)) return;
    if (seen.has(absUrl)) return;

    const rowText = $(el).text().replace(/\s+/g, " ").trim();
    const looksLikeDoc =
      /\.pdf(\?|$)/i.test(absUrl) ||
      /document|go\.|g\.o\.|notice|order|circular|tender|release/i.test(
        `${title} ${absUrl}`,
      );
    if (!looksLikeDoc) return;

    seen.add(absUrl);
    items.push({
      title,
      url: absUrl,
      publishedOn: null,
      text: rowText.slice(0, 2000),
    });
  });

  return items;
}

export function isSummaryNumericallyGrounded(
  summary: string,
  sourceText: string,
): boolean {
  return verifyNumbersAgainstEvidence(summary, sourceText).valid;
}

export function splitIntoChunks(text: string, maxChars = 1000): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < cleaned.length) {
    chunks.push(cleaned.slice(cursor, cursor + maxChars));
    cursor += maxChars;
  }
  return chunks;
}
