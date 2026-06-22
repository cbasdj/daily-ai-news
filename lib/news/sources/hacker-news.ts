import { fetchWithTimeout } from "@/lib/news/fetch-timeout";
import type { NewsCategory, NewsSource, RawNewsItem } from "@/lib/news/types";
import { safeIsoDate, truncateText } from "@/lib/news/text";

type HnItem = {
  id: number;
  deleted?: boolean;
  dead?: boolean;
  type?: string;
  by?: string;
  time?: number;
  text?: string;
  title?: string;
  url?: string;
  score?: number;
  descendants?: number;
};

const AI_TERMS = [
  "ai",
  "artificial intelligence",
  "llm",
  "large language model",
  "agent",
  "rag",
  "embedding",
  "inference",
  "transformer",
  "gpt",
  "claude",
  "gemini",
  "deepseek",
  "mistral",
  "llama",
  "openai",
  "anthropic",
  "hugging face",
  "vector database",
  "speech",
  "voice",
  "audio",
  "tts",
  "asr",
  "speech recognition",
  "speech-to-text",
  "text-to-speech",
  "transcription",
  "diarization",
  "voice clone",
  "voice cloning",
  "voice agent",
  "realtime audio",
  "real-time audio"
];

export const hackerNewsSource: NewsSource = {
  name: "hacker-news",
  async fetch() {
    const scanLimit = Number(process.env.HN_STORY_SCAN_LIMIT ?? 60);
    const ids = await fetchJson<number[]>(
      "https://hacker-news.firebaseio.com/v0/topstories.json"
    );
    const results = await Promise.allSettled(
      ids.slice(0, scanLimit).map((id) =>
        fetchJson<HnItem>(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)
      )
    );

    return results
      .filter((result): result is PromiseFulfilledResult<HnItem> => {
        return result.status === "fulfilled";
      })
      .map((result) => result.value)
      .filter(isUsableStory)
      .filter(isAiRelevant)
      .slice(0, 12)
      .map(mapHnItem);
  }
};

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetchWithTimeout(url, {
    headers: {
      "user-agent": "Daily AI News MVP/0.1"
    },
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Hacker News returned ${response.status}`);
  }

  return response.json() as Promise<T>;
}

function isUsableStory(item: HnItem) {
  return (
    item &&
    !item.deleted &&
    !item.dead &&
    item.type === "story" &&
    Boolean(item.title)
  );
}

function isAiRelevant(item: HnItem) {
  const haystack = `${item.title ?? ""} ${item.url ?? ""} ${item.text ?? ""}`.toLowerCase();
  return AI_TERMS.some((term) => haystack.includes(term));
}

function mapHnItem(item: HnItem): RawNewsItem {
  const score = item.score ?? 0;
  const comments = item.descendants ?? 0;

  return {
    title: item.title ?? "Untitled Hacker News story",
    url: item.url ?? `https://news.ycombinator.com/item?id=${item.id}`,
    source: "Hacker News",
    publishedAt: safeIsoDate(item.time ? item.time * 1000 : null),
    author: item.by ?? null,
    summary: truncateText(`${score} points, ${comments} comments on Hacker News.`, 260),
    content: truncateText(item.text ?? "", 900),
    categoryHint: inferHnCategory(item),
    tags: ["hacker-news"],
    sourceScore: Math.min(10, 5 + Math.floor(score / 120))
  };
}

function inferHnCategory(item: HnItem): NewsCategory {
  const haystack = `${item.title ?? ""} ${item.url ?? ""}`.toLowerCase();

  if (haystack.includes("github.com") || haystack.includes("open source")) {
    return "open_source";
  }

  if (haystack.includes("paper") || haystack.includes("arxiv")) {
    return "paper";
  }

  if (
    haystack.includes("model") ||
    haystack.includes("api") ||
    haystack.includes("launch") ||
    haystack.includes("release")
  ) {
    return "product_model";
  }

  return "industry";
}
