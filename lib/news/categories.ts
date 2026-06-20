import type { NewsCategory, RawNewsItem } from "@/lib/news/types";

const OPEN_SOURCE_TERMS = [
  "github",
  "open source",
  "open-source",
  "repo",
  "library",
  "framework",
  "sdk",
  "toolkit",
  "agent framework"
];

const PAPER_TERMS = [
  "arxiv",
  "paper",
  "benchmark",
  "dataset",
  "research",
  "evaluation",
  "preprint"
];

const PRODUCT_MODEL_TERMS = [
  "model",
  "llm",
  "gpt",
  "claude",
  "gemini",
  "deepseek",
  "kimi",
  "qwen",
  "llama",
  "mistral",
  "release",
  "launch",
  "api",
  "pricing"
];

export function inferCategory(item: RawNewsItem): NewsCategory {
  if (item.categoryHint) {
    return item.categoryHint;
  }

  const haystack = `${item.title} ${item.url} ${item.summary ?? ""} ${
    item.tags?.join(" ") ?? ""
  }`.toLowerCase();

  if (OPEN_SOURCE_TERMS.some((term) => haystack.includes(term))) {
    return "open_source";
  }

  if (PAPER_TERMS.some((term) => haystack.includes(term))) {
    return "paper";
  }

  if (PRODUCT_MODEL_TERMS.some((term) => haystack.includes(term))) {
    return "product_model";
  }

  return "industry";
}

export function isNewsCategory(value: string): value is NewsCategory {
  return (
    value === "product_model" ||
    value === "paper" ||
    value === "open_source" ||
    value === "industry"
  );
}
