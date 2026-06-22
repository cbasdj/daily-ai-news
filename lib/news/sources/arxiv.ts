import { XMLParser } from "fast-xml-parser";
import { fetchWithTimeout } from "@/lib/news/fetch-timeout";
import type { NewsSource, RawNewsItem } from "@/lib/news/types";
import {
  parseAtomLink,
  parseXmlText,
  toArray
} from "@/lib/news/rss";
import { safeIsoDate, stripHtml, truncateText } from "@/lib/news/text";

const ARXIV_QUERY = [
  "cat:cs.AI",
  "cat:cs.CL",
  "cat:cs.LG",
  "cat:stat.ML"
].join(" OR ");
const ARXIV_SPEECH_QUERY = [
  "cat:eess.AS",
  "cat:cs.SD",
  "cat:cs.MM"
].join(" OR ");

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  textNodeName: "text"
});

export const arxivSource: NewsSource = {
  name: "arxiv",
  async fetch() {
    const maxResults = Number(process.env.ARXIV_MAX_RESULTS ?? 4);
    const speechMaxResults = Number(process.env.ARXIV_SPEECH_MAX_RESULTS ?? 4);
    const [general, speech] = await Promise.all([
      fetchArxivQuery(ARXIV_QUERY, maxResults),
      fetchArxivQuery(ARXIV_SPEECH_QUERY, speechMaxResults)
    ]);

    return [...general, ...speech];
  }
};

async function fetchArxivQuery(query: string, maxResults: number) {
    const url = new URL("https://export.arxiv.org/api/query");
    url.searchParams.set("search_query", query);
    url.searchParams.set("start", "0");
    url.searchParams.set("max_results", String(maxResults));
    url.searchParams.set("sortBy", "submittedDate");
    url.searchParams.set("sortOrder", "descending");

    const response = await fetchWithTimeout(url, {
      headers: {
        "user-agent": "Daily AI News MVP/0.1"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`arXiv returned ${response.status}`);
    }

    const xml = await response.text();
    const data = parser.parse(xml);

    return toArray(data?.feed?.entry).map(parseArxivEntry);
  }

function parseArxivEntry(entry: Record<string, unknown>): RawNewsItem {
  const tags = toArray(entry.category as Record<string, unknown> | Record<string, unknown>[])
    .map((category) => parseXmlText(category.term))
    .filter(Boolean);

  return {
    title: stripHtml(parseXmlText(entry.title)),
    url: parseAtomLink(entry.link),
    source: "arXiv",
    publishedAt: safeIsoDate(
      parseXmlText(entry.published) || parseXmlText(entry.updated)
    ),
    author: parseAuthors(entry.author),
    summary: truncateText(parseXmlText(entry.summary), 900),
    content: truncateText(parseXmlText(entry.summary), 1800),
    categoryHint: "paper",
    tags,
    sourceScore: isSpeechPaper(tags) ? 5 : 4
  };
}

function parseAuthors(value: unknown) {
  const names = toArray(value as Record<string, unknown> | Record<string, unknown>[])
    .map((author) => stripHtml(parseXmlText(author.name)))
    .filter(Boolean);

  return names.length > 0 ? names.join(", ") : null;
}

function isSpeechPaper(tags: string[]) {
  return tags.some((tag) => ["eess.AS", "cs.SD", "cs.MM"].includes(tag));
}
