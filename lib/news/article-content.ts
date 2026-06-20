import { stripHtml, truncateText } from "@/lib/news/text";
import type { PreparedNewsItem } from "@/lib/news/dedupe";

const SKIP_FULL_TEXT_SOURCES = new Set([
  "GitHub",
  "Hugging Face Models",
  "Hacker News",
  "arXiv"
]);

export async function hydrateArticleContent(items: PreparedNewsItem[]) {
  const enabled = process.env.FETCH_ARTICLE_FULL_TEXT !== "false";

  if (!enabled) {
    return items;
  }

  const timeoutMs = Number(process.env.ARTICLE_FETCH_TIMEOUT_MS ?? 8000);
  const maxChars = Number(process.env.ARTICLE_FULL_TEXT_MAX_CHARS ?? 3500);

  const hydrated = await Promise.all(
    items.map(async (item) => {
      if (SKIP_FULL_TEXT_SOURCES.has(item.source)) {
        return item;
      }

      try {
        const fullText = await fetchArticleText(item.url, timeoutMs, maxChars);

        if (!fullText || fullText.length < 160) {
          return item;
        }

        return {
          ...item,
          content: mergeContent(item.content, fullText, maxChars)
        };
      } catch {
        return item;
      }
    })
  );

  return hydrated;
}

async function fetchArticleText(
  url: string,
  timeoutMs: number,
  maxChars: number
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      headers: {
        accept: "text/html,application/xhtml+xml",
        "user-agent": "Daily AI News MVP/0.1"
      },
      signal: controller.signal,
      cache: "no-store"
    });

    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.includes("html")) {
      return "";
    }

    const html = await response.text();
    return truncateText(extractReadableText(html), maxChars);
  } finally {
    clearTimeout(timeout);
  }
}

function extractReadableText(html: string) {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ");

  const articleMatch =
    cleaned.match(/<article[\s\S]*?<\/article>/i)?.[0] ??
    cleaned.match(/<main[\s\S]*?<\/main>/i)?.[0] ??
    cleaned;

  const paragraphText = Array.from(
    articleMatch.matchAll(/<(p|h1|h2|h3|li)[^>]*>([\s\S]*?)<\/\1>/gi)
  )
    .map((match) => stripHtml(match[2]))
    .filter((text) => text.length > 40)
    .join("\n");

  if (paragraphText.length > 240) {
    return paragraphText;
  }

  const description =
    extractMeta(cleaned, "og:description") ??
    extractMeta(cleaned, "twitter:description") ??
    extractMeta(cleaned, "description");

  return description ? stripHtml(description) : stripHtml(articleMatch);
}

function extractMeta(html: string, name: string) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const propertyPattern = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escapedName}["'][^>]+content=["']([^"']+)["'][^>]*>`,
    "i"
  );
  const contentPattern = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escapedName}["'][^>]*>`,
    "i"
  );

  return html.match(propertyPattern)?.[1] ?? html.match(contentPattern)?.[1];
}

function mergeContent(
  existing: string | null | undefined,
  fullText: string,
  maxChars: number
) {
  const merged = [existing, fullText].filter(Boolean).join("\n\n原文正文摘录：\n");
  return truncateText(merged, maxChars);
}
