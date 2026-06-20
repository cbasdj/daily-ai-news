import { createServerSupabaseClient } from "@/lib/db/supabase";
import type {
  ArticleInsert,
  ArticleRow,
  DailyDigestInsert,
  DigestWithArticles
} from "@/lib/db/types";
import {
  CATEGORY_LABELS,
  NEWS_CATEGORIES,
  type EnrichedNewsItem,
  type NewsCategory
} from "@/lib/news/types";

export function mapNewsItemToArticleInsert(item: EnrichedNewsItem): ArticleInsert {
  return {
    title: item.title,
    url: item.url,
    normalized_url: item.normalizedUrl,
    source: item.source,
    author: item.author ?? null,
    published_at: item.publishedAt,
    raw_summary: item.summary ?? null,
    raw_content: item.content ?? null,
    category: item.category,
    ai_summary: item.aiSummary,
    recommendation_reason: item.recommendationReason,
    importance_score: item.importanceScore,
    content_hash: item.contentHash,
    tags: item.tags ?? []
  };
}

export async function upsertArticles(items: EnrichedNewsItem[]) {
  const supabase = createServerSupabaseClient();

  if (!supabase) {
    throw new Error("Missing Supabase environment variables.");
  }

  if (items.length === 0) {
    return [];
  }

  const payload = items.map(mapNewsItemToArticleInsert);
  const { data, error } = await supabase
    .from("articles")
    .upsert(payload, { onConflict: "content_hash" })
    .select("*");

  if (error) {
    throw new Error(`Failed to upsert articles: ${error.message}`);
  }

  return data ?? [];
}

export async function upsertDailyDigest(input: DailyDigestInsert) {
  const supabase = createServerSupabaseClient();

  if (!supabase) {
    throw new Error("Missing Supabase environment variables.");
  }

  const { data, error } = await supabase
    .from("daily_digests")
    .upsert(input, { onConflict: "digest_date" })
    .select("*")
    .single();

  if (error) {
    throw new Error(`Failed to upsert daily digest: ${error.message}`);
  }

  return data;
}

export async function getArticleById(id: string) {
  const supabase = createServerSupabaseClient();

  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    return null;
  }

  return data;
}

export async function getLatestDigestWithArticles(): Promise<DigestWithArticles | null> {
  const supabase = createServerSupabaseClient();

  if (!supabase) {
    return null;
  }

  const { data: digest, error } = await supabase
    .from("daily_digests")
    .select("*")
    .order("digest_date", { ascending: false })
    .limit(1)
    .single();

  if (error || !digest) {
    return null;
  }

  const categoryArticleIds = digest.category_article_ids ?? {};
  const articleIds = new Set<string>([
    ...(digest.top_article_ids ?? []),
    ...Object.values(categoryArticleIds).flat()
  ]);

  if (articleIds.size === 0) {
    return {
      digest,
      topArticles: [],
      categories: emptyCategoryMap()
    };
  }

  const { data: articles, error: articlesError } = await supabase
    .from("articles")
    .select("*")
    .in("id", Array.from(articleIds));

  if (articlesError || !articles) {
    return {
      digest,
      topArticles: [],
      categories: emptyCategoryMap()
    };
  }

  const byId = new Map(articles.map((article) => [article.id, article]));
  const topArticles = digest.top_article_ids
    .map((id) => byId.get(id))
    .filter(Boolean) as ArticleRow[];

  const categories = emptyCategoryMap();
  for (const category of NEWS_CATEGORIES) {
    categories[category] = (categoryArticleIds[category] ?? [])
      .map((id) => byId.get(id))
      .filter(Boolean) as ArticleRow[];
  }

  return {
    digest,
    topArticles,
    categories
  };
}

export function emptyCategoryMap() {
  return NEWS_CATEGORIES.reduce(
    (acc, category) => {
      acc[category] = [];
      return acc;
    },
    {} as Record<NewsCategory, ArticleRow[]>
  );
}

export function buildDigestTitle(date: string) {
  return `${date} ${CATEGORY_LABELS.product_model.replace("产品/", "AI ")}`;
}
