import { shouldExcludeItem } from "@/lib/news/interests";
import { fetchWithTimeout } from "@/lib/news/fetch-timeout";
import type { NewsSource, RawNewsItem } from "@/lib/news/types";
import { safeIsoDate, truncateText } from "@/lib/news/text";

type GitHubSearchResponse = {
  items?: GitHubRepository[];
};

type GitHubRepository = {
  id: number;
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  language: string | null;
  topics?: string[];
  owner?: {
    login?: string;
  };
};

const DEFAULT_TOPICS = [
  "llm",
  "ai-agent",
  "rag",
  "mcp",
  "generative-ai",
  "automatic-speech-recognition",
  "text-to-speech",
  "speech-to-text",
  "voice-agent",
  "speech-recognition"
];
const AI_RELEVANCE_TERMS = [
  "ai",
  "agent",
  "llm",
  "rag",
  "mcp",
  "model",
  "workflow",
  "automation",
  "deep learning",
  "machine learning",
  "inference",
  "prompt",
  "copilot",
  "assistant",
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
  "wake word"
];

export const githubSource: NewsSource = {
  name: "github",
  async fetch() {
    const topics = getTopics();
    const lookbackDays = Number(process.env.GITHUB_REPO_LOOKBACK_DAYS ?? 14);
    const createdAfter = getIsoDateDaysAgo(lookbackDays);
    const items: RawNewsItem[] = [];
    const seen = new Set<number>();

    for (const topic of topics) {
      const repos = await searchRepositories(topic, createdAfter);

      for (const repo of repos) {
        if (seen.has(repo.id)) {
          continue;
        }

        if (!isUsefulRepository(repo)) {
          continue;
        }

        const item = mapRepository(repo, topic);
        if (shouldExcludeItem(item)) {
          continue;
        }

        seen.add(repo.id);
        items.push(item);
      }
    }

    return items
      .sort((a, b) => (b.sourceScore ?? 0) - (a.sourceScore ?? 0))
      .slice(0, Number(process.env.GITHUB_REPO_LIMIT ?? 8));
  }
};

async function searchRepositories(topic: string, createdAfter: string) {
  const url = new URL("https://api.github.com/search/repositories");
  url.searchParams.set("q", `topic:${topic} created:>${createdAfter}`);
  url.searchParams.set("sort", "stars");
  url.searchParams.set("order", "desc");
  url.searchParams.set("per_page", "6");

  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "user-agent": "Daily AI News MVP/0.1"
  };

  if (process.env.GITHUB_TOKEN) {
    headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const response = await fetchWithTimeout(url, {
    headers,
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`GitHub search returned ${response.status}`);
  }

  const data = (await response.json()) as GitHubSearchResponse;
  return data.items ?? [];
}

function mapRepository(repo: GitHubRepository, topic: string): RawNewsItem {
  const stars = repo.stargazers_count ?? 0;
  const summaryParts = [
    repo.description,
    `${stars} stars`,
    repo.language ? `language: ${repo.language}` : null,
    repo.topics?.length ? `topics: ${repo.topics.slice(0, 8).join(", ")}` : null
  ].filter(Boolean);

  return {
    title: `GitHub 新项目：${repo.full_name}`,
    url: repo.html_url,
    source: "GitHub",
    publishedAt: safeIsoDate(repo.created_at || repo.pushed_at || repo.updated_at),
    author: repo.owner?.login ?? null,
    summary: truncateText(summaryParts.join(" · "), 800),
    content: truncateText(summaryParts.join(" · "), 1400),
    categoryHint: "open_source",
    tags: ["github", topic, ...(repo.topics ?? [])],
    sourceScore: Math.min(7, 4 + Math.floor(Math.log10(stars + 1) * 1.5))
  };
}

function isUsefulRepository(repo: GitHubRepository) {
  const stars = repo.stargazers_count ?? 0;
  const minStars = Number(process.env.GITHUB_REPO_MIN_STARS ?? 80);

  if (stars < minStars) {
    return false;
  }

  const haystack = `${repo.full_name} ${repo.description ?? ""} ${
    repo.topics?.join(" ") ?? ""
  }`.toLowerCase();

  return AI_RELEVANCE_TERMS.some((term) => haystack.includes(term));
}

function getTopics() {
  const raw = process.env.GITHUB_REPO_TOPICS;

  if (!raw) {
    return DEFAULT_TOPICS;
  }

  return raw
    .split(",")
    .map((topic) => topic.trim())
    .filter(Boolean)
    .slice(0, 10);
}

function getIsoDateDaysAgo(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}
