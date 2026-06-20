export const NEWS_CATEGORIES = [
  "product_model",
  "paper",
  "open_source",
  "industry"
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export type RawNewsItem = {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  author?: string | null;
  summary?: string | null;
  content?: string | null;
  categoryHint?: NewsCategory;
  tags?: string[];
  sourceScore?: number;
};

export type EnrichedNewsItem = RawNewsItem & {
  normalizedUrl: string;
  contentHash: string;
  category: NewsCategory;
  aiSummary: string;
  recommendationReason: string;
  importanceScore: number;
};

export type NewsSourceResult = {
  source: string;
  items: RawNewsItem[];
  error?: string;
};

export type NewsSource = {
  name: string;
  fetch: () => Promise<RawNewsItem[]>;
};

export const CATEGORY_LABELS: Record<NewsCategory, string> = {
  product_model: "产品/模型动态",
  paper: "论文速递",
  open_source: "开源项目",
  industry: "产业动态"
};
