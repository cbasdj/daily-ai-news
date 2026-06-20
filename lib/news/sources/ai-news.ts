import type { NewsSource, RawNewsItem } from "@/lib/news/types";
import { fetchRssFeed, type RssFeedConfig } from "@/lib/news/rss";

const AI_RSS_FEEDS: RssFeedConfig[] = [
  {
    name: "OpenAI News",
    url: "https://openai.com/news/rss.xml",
    categoryHint: "product_model",
    sourceScore: 10,
    limit: 8
  },
  {
    name: "The Decoder",
    url: "https://the-decoder.com/feed/",
    categoryHint: "product_model",
    sourceScore: 9,
    limit: 8
  },
  {
    name: "TechCrunch AI",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
    categoryHint: "industry",
    sourceScore: 9,
    limit: 8
  },
  {
    name: "The Verge AI",
    url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    categoryHint: "industry",
    sourceScore: 9,
    limit: 8
  },
  {
    name: "VentureBeat AI",
    url: "https://venturebeat.com/category/ai/feed/",
    categoryHint: "industry",
    sourceScore: 8,
    limit: 8
  },
  {
    name: "MIT Technology Review AI",
    url: "https://www.technologyreview.com/topic/artificial-intelligence/feed/",
    categoryHint: "industry",
    sourceScore: 8,
    limit: 6
  },
  {
    name: "Product Hunt",
    url: "https://www.producthunt.com/feed",
    categoryHint: "industry",
    sourceScore: 7,
    limit: 6
  },
  {
    name: "Ars Technica Technology Lab",
    url: "https://feeds.arstechnica.com/arstechnica/technology-lab",
    categoryHint: "industry",
    sourceScore: 6,
    limit: 5
  },
  {
    name: "Google AI Blog",
    url: "https://blog.google/technology/ai/rss/",
    categoryHint: "product_model",
    sourceScore: 8,
    limit: 6
  },
  {
    name: "Hugging Face Blog",
    url: "https://huggingface.co/blog/feed.xml",
    categoryHint: "open_source",
    sourceScore: 8,
    limit: 6
  },
  {
    name: "Import AI",
    url: "https://importai.substack.com/feed",
    categoryHint: "industry",
    sourceScore: 6,
    limit: 5
  },
  {
    name: "NVIDIA Technical Blog",
    url: "https://developer.nvidia.com/blog/category/generative-ai/feed/",
    categoryHint: "product_model",
    sourceScore: 7,
    limit: 5
  },
  {
    name: "BAIR Blog",
    url: "https://bair.berkeley.edu/blog/feed.xml",
    categoryHint: "paper",
    sourceScore: 4,
    limit: 2
  }
];

export const aiNewsSource: NewsSource = {
  name: "ai-news-rss",
  async fetch() {
    const feeds = [...AI_RSS_FEEDS, ...getExtraRssFeeds()];
    const results = await Promise.allSettled(feeds.map(fetchRssFeed));
    const items: RawNewsItem[] = [];

    for (const result of results) {
      if (result.status === "fulfilled") {
        items.push(...result.value);
      }
    }

    return items;
  }
};

function getExtraRssFeeds(): RssFeedConfig[] {
  const raw = process.env.EXTRA_RSS_FEEDS_JSON;

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as RssFeedConfig[];

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((feed) => {
      return (
        typeof feed.name === "string" &&
        typeof feed.url === "string" &&
        feed.name.length > 0 &&
        feed.url.length > 0
      );
    });
  } catch (error) {
    console.error("Invalid EXTRA_RSS_FEEDS_JSON", error);
    return [];
  }
}
