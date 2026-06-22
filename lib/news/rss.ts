import { XMLParser } from "fast-xml-parser";
import type { NewsCategory, RawNewsItem } from "@/lib/news/types";
import { fetchWithTimeout } from "@/lib/news/fetch-timeout";
import { firstMeaningfulText, safeIsoDate, stripHtml, truncateText } from "./text";

export type RssFeedConfig = {
  name: string;
  url: string;
  categoryHint?: NewsCategory;
  sourceScore?: number;
  limit?: number;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  textNodeName: "text",
  cdataPropName: "cdata",
  removeNSPrefix: false
});

export async function fetchRssFeed(config: RssFeedConfig): Promise<RawNewsItem[]> {
  const response = await fetchWithTimeout(config.url, {
    headers: {
      "user-agent": "Daily AI News MVP/0.1"
    },
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`${config.name} returned ${response.status}`);
  }

  const xml = await response.text();
  const data = parser.parse(xml);
  const rssItems = toArray(data?.rss?.channel?.item);
  const atomItems = toArray(data?.feed?.entry);
  const items = rssItems.length > 0 ? rssItems.map(parseRssItem) : atomItems.map(parseAtomItem);

  return items
    .filter((item) => item.title && item.url)
    .slice(0, config.limit ?? 8)
    .map((item) => ({
      ...item,
      source: config.name,
      categoryHint: config.categoryHint ?? item.categoryHint,
      sourceScore: config.sourceScore ?? item.sourceScore ?? 5
    }));
}

export function parseXmlText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map(parseXmlText).filter(Boolean).join(" ");
  }

  if (value && typeof value === "object") {
    const objectValue = value as Record<string, unknown>;
    return parseXmlText(
      objectValue.text ?? objectValue.cdata ?? objectValue["#text"] ?? ""
    );
  }

  return "";
}

export function toArray<T>(value: T | T[] | null | undefined): T[] {
  if (!value) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

export function parseAtomLink(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  const links = toArray(value as Record<string, unknown> | Record<string, unknown>[]);
  const alternate =
    links.find((link) => link.rel === "alternate" && typeof link.href === "string") ??
    links.find((link) => typeof link.href === "string");

  if (alternate?.href && typeof alternate.href === "string") {
    return alternate.href;
  }

  return parseXmlText(value);
}

function parseRssItem(item: Record<string, unknown>): RawNewsItem {
  const title = stripHtml(parseXmlText(item.title));
  const url = parseXmlText(item.link) || parseXmlText(item.guid);
  const summary = firstMeaningfulText(
    parseXmlText(item.description),
    parseXmlText(item["content:encoded"]),
    parseXmlText(item.summary)
  );

  return {
    title,
    url,
    source: "",
    publishedAt: safeIsoDate(
      parseXmlText(item.pubDate) ||
        parseXmlText(item.published) ||
        parseXmlText(item.updated) ||
        parseXmlText(item["dc:date"])
    ),
    author:
      stripHtml(parseXmlText(item.author) || parseXmlText(item["dc:creator"])) ||
      null,
    summary: truncateText(summary, 900),
    content: truncateText(summary, 1800)
  };
}

function parseAtomItem(item: Record<string, unknown>): RawNewsItem {
  const summary = firstMeaningfulText(
    parseXmlText(item.summary),
    parseXmlText(item.content)
  );

  return {
    title: stripHtml(parseXmlText(item.title)),
    url: parseAtomLink(item.link),
    source: "",
    publishedAt: safeIsoDate(
      parseXmlText(item.published) || parseXmlText(item.updated)
    ),
    author: parseAuthor(item.author),
    summary: truncateText(summary, 900),
    content: truncateText(summary, 1800)
  };
}

function parseAuthor(value: unknown) {
  if (!value) {
    return null;
  }

  const authors = toArray(value as Record<string, unknown> | Record<string, unknown>[]);
  const names = authors
    .map((author) => stripHtml(parseXmlText(author.name ?? author)))
    .filter(Boolean);

  return names.length > 0 ? names.join(", ") : null;
}
