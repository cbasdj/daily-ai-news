import { enrichNewsItems } from "@/lib/ai/openai-compatible";
import { upsertArticles, upsertDailyDigest } from "@/lib/db/repositories";
import type { ArticleRow } from "@/lib/db/types";
import { sendDailyReportNotifications } from "@/lib/notifications/report";
import { hydrateArticleContent } from "@/lib/news/article-content";
import { dedupeRawNewsItems } from "@/lib/news/dedupe";
import { fetchAllNewsSources } from "@/lib/news";
import {
  buildDailyReport,
  buildDigestWithArticles,
  writeLatestHtmlSnapshot
} from "@/lib/news/report";
import {
  CATEGORY_LABELS,
  NEWS_CATEGORIES,
  type NewsCategory
} from "@/lib/news/types";

export type DailyAiNewsJobResult = {
  digestDate: string;
  sourceCount: number;
  fetchedCount: number;
  dedupedCount: number;
  savedCount: number;
  digestId: string;
  htmlSnapshotPath: string | null;
  notifications: Array<{
    channel: string;
    ok: boolean;
    error?: string;
  }>;
  sourceErrors: Array<{
    source: string;
    error: string;
  }>;
};

export async function runDailyAiNewsJob(): Promise<DailyAiNewsJobResult> {
  const sourceResults = await fetchAllNewsSources();
  const rawItems = sourceResults.flatMap((result) => result.items);
  const sourceErrors = sourceResults
    .filter((result) => result.error)
    .map((result) => ({
      source: result.source,
      error: result.error ?? "unknown source error"
    }));

  const maxItems = Number(process.env.AI_NEWS_MAX_ITEMS_PER_RUN ?? 24);
  const dedupedItems = dedupeRawNewsItems(rawItems).slice(0, maxItems);
  const hydratedItems = await hydrateArticleContent(dedupedItems);
  const enrichedItems = await enrichNewsItems(hydratedItems);
  const savedArticles = (await upsertArticles(enrichedItems)) as ArticleRow[];
  const sortedArticles = [...savedArticles].sort((a, b) => {
    const scoreDiff = b.importance_score - a.importance_score;
    if (scoreDiff !== 0) {
      return scoreDiff;
    }

    return (
      new Date(b.published_at ?? 0).getTime() -
      new Date(a.published_at ?? 0).getTime()
    );
  });

  const digestDate = getDigestDate();
  const categoryArticleIds = buildCategoryArticleIds(sortedArticles);
  const topArticleIds = pickTopArticles(sortedArticles, 3).map(
    (article) => article.id
  );
  const digest = await upsertDailyDigest({
    digest_date: digestDate,
    title: `${digestDate} 每日 AI 资讯早报`,
    summary: buildDigestSummary(topArticleIds.length, sortedArticles[0]?.title),
    top_article_ids: topArticleIds,
    category_article_ids: categoryArticleIds,
    source_count: sourceResults.filter((result) => !result.error).length,
    article_count: savedArticles.length,
    model: process.env.AI_MODEL ?? "fallback",
    generated_at: new Date().toISOString()
  });
  const digestWithArticles = buildDigestWithArticles(
    digest,
    sortedArticles,
    topArticleIds,
    categoryArticleIds
  );
  const report = buildDailyReport(digestWithArticles);
  const htmlSnapshotPath = await writeSnapshotSafely(digestWithArticles);
  const notifications = await sendDailyReportNotifications(report);

  for (const result of notifications) {
    if (result.ok) {
      console.info(`daily report notification sent: ${result.channel}`);
    } else {
      console.error(
        `daily report notification failed: ${result.channel}`,
        result.error
      );
    }
  }

  return {
    digestDate,
    sourceCount: sourceResults.filter((result) => !result.error).length,
    fetchedCount: rawItems.length,
    dedupedCount: dedupedItems.length,
    savedCount: savedArticles.length,
    digestId: digest.id,
    htmlSnapshotPath,
    notifications,
    sourceErrors
  };
}

export function getDigestDate() {
  const timeZone = process.env.DIGEST_TIME_ZONE ?? "Asia/Shanghai";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function buildCategoryArticleIds(
  articles: Array<{ id: string; category: NewsCategory }>
) {
  return NEWS_CATEGORIES.reduce(
    (acc, category) => {
      acc[category] = articles
        .filter((article) => article.category === category)
        .slice(0, 8)
        .map((article) => article.id);
      return acc;
    },
    {} as Record<NewsCategory, string[]>
  );
}

function pickTopArticles<
  T extends {
    id: string;
    source: string;
    category: NewsCategory;
    importance_score: number;
    published_at: string | null;
  }
>(articles: T[], limit: number) {
  const picked: T[] = [];
  const sourceCounts = new Map<string, number>();
  const categoryCounts = new Map<NewsCategory, number>();

  for (const article of articles) {
    const sourceCount = sourceCounts.get(article.source) ?? 0;
    const categoryCount = categoryCounts.get(article.category) ?? 0;

    if (sourceCount >= 1 && picked.length < limit - 1) {
      continue;
    }

    if (categoryCount >= 2) {
      continue;
    }

    picked.push(article);
    sourceCounts.set(article.source, sourceCount + 1);
    categoryCounts.set(article.category, categoryCount + 1);

    if (picked.length >= limit) {
      return picked;
    }
  }

  for (const article of articles) {
    if (!picked.some((pickedArticle) => pickedArticle.id === article.id)) {
      picked.push(article);
    }

    if (picked.length >= limit) {
      break;
    }
  }

  return picked;
}

function buildDigestSummary(topCount: number, firstTitle?: string) {
  if (topCount === 0) {
    return "本次任务未抓取到可入库的资讯。";
  }

  return firstTitle
    ? `今日重点收录 ${topCount} 条，首条关注「${firstTitle}」。`
    : `今日重点收录 ${topCount} 条。`;
}

export function categoryLabel(category: NewsCategory) {
  return CATEGORY_LABELS[category];
}

async function writeSnapshotSafely(
  data: ReturnType<typeof buildDigestWithArticles>
) {
  try {
    return await writeLatestHtmlSnapshot(data);
  } catch (error) {
    console.error("failed to write latest html snapshot", error);
    return null;
  }
}
