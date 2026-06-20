import type { NewsSourceResult } from "@/lib/news/types";
import { aiNewsSource } from "@/lib/news/sources/ai-news";
import { arxivSource } from "@/lib/news/sources/arxiv";
import { githubSource } from "@/lib/news/sources/github";
import { hackerNewsSource } from "@/lib/news/sources/hacker-news";
import { huggingFaceModelsSource } from "@/lib/news/sources/hugging-face-models";

const SOURCES = [
  aiNewsSource,
  hackerNewsSource,
  githubSource,
  huggingFaceModelsSource,
  arxivSource
];

export async function fetchAllNewsSources(): Promise<NewsSourceResult[]> {
  const results = await Promise.allSettled(
    SOURCES.map(async (source) => ({
      source: source.name,
      items: await source.fetch()
    }))
  );

  return results.map((result, index) => {
    if (result.status === "fulfilled") {
      return result.value;
    }

    return {
      source: SOURCES[index].name,
      items: [],
      error:
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason)
    };
  });
}
