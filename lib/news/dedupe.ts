import { createHash } from "node:crypto";
import type { RawNewsItem } from "@/lib/news/types";
import {
  getEffectiveSourceScore,
  shouldExcludeItem
} from "@/lib/news/interests";

export type PreparedNewsItem = RawNewsItem & {
  normalizedUrl: string;
  contentHash: string;
};

const TRACKING_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "ref",
  "ref_src",
  "fbclid",
  "gclid"
];

export function normalizeUrl(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();

    for (const param of TRACKING_PARAMS) {
      url.searchParams.delete(param);
    }

    if (url.pathname !== "/") {
      url.pathname = url.pathname.replace(/\/+$/, "");
    }

    url.searchParams.sort();
    return url.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function dedupeRawNewsItems(items: RawNewsItem[]) {
  const byKey = new Map<string, PreparedNewsItem>();

  for (const item of items) {
    if (!item.title || !item.url) {
      continue;
    }

    if (shouldExcludeItem(item)) {
      continue;
    }

    const normalizedUrl = normalizeUrl(item.url);
    const contentHash = hashContent(normalizedUrl);
    const prepared: PreparedNewsItem = {
      ...item,
      normalizedUrl,
      contentHash
    };
    const current = byKey.get(contentHash);

    if (!current || scoreForKeeping(prepared) > scoreForKeeping(current)) {
      byKey.set(contentHash, prepared);
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const scoreDiff = getEffectiveSourceScore(b) - getEffectiveSourceScore(a);
    if (scoreDiff !== 0) {
      return scoreDiff;
    }

    return (
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  });
}

function hashContent(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function scoreForKeeping(item: RawNewsItem) {
  return (
    getEffectiveSourceScore(item) * 10000000000000 +
    new Date(item.publishedAt).getTime()
  );
}
