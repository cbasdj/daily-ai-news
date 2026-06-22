import { BriefList } from "@/components/brief-list";
import { RefreshCw } from "lucide-react";
import { NewsCard } from "@/components/news-card";
import { NewsSection } from "@/components/news-section";
import { RegenerateButton } from "@/components/regenerate-button";
import { SendDingTalkButton } from "@/components/send-dingtalk-button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { getLatestDigestWithArticles } from "@/lib/db/repositories";
import { getRepresentativeArticles } from "@/lib/news/selection";
import { NEWS_CATEGORIES } from "@/lib/news/types";
import { formatDigestDate, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getLatestDigestWithArticles();
  const briefArticles = data ? getRepresentativeArticles(data) : [];
  const briefArticleIds = briefArticles.map((article) => article.id);
  const briefArticleIdSet = new Set(briefArticleIds);
  const canRegenerate =
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_MANUAL_REGENERATE === "true";

  return (
    <main className="min-h-screen">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-normal sm:text-3xl">
                每日 AI 资讯早报
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {data
                  ? `${formatDigestDate(data.digest.digest_date)} · ${data.digest.article_count} 条资讯`
                  : "等待首次 cron 生成"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="gap-2 bg-white px-3 py-1.5">
                <RefreshCw className="size-3.5" />
                {data ? `生成于 ${formatDateTime(data.digest.generated_at)}` : "尚未生成"}
              </Badge>
              {data ? <SendDingTalkButton /> : null}
              {canRegenerate ? <RegenerateButton /> : null}
            </div>
          </div>
          {data?.digest.summary ? (
            <p className="max-w-3xl text-sm leading-6 text-slate-700">
              {data.digest.summary}
            </p>
          ) : null}
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {!data ? <EmptyState /> : null}

        {data ? (
          <>
            <BriefList articles={briefArticles} />

            <Separator />

            <section className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold tracking-normal">
                  今日重点 3 条
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  按重要性评分与发布时间综合排序
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-3">
                {data.topArticles.map((article) => (
                  <NewsCard
                    key={article.id}
                    article={article}
                    appearsInBrief={briefArticleIdSet.has(article.id)}
                  />
                ))}
              </div>
            </section>

            <Separator />

            {NEWS_CATEGORIES.map((category) => (
              <NewsSection
                key={category}
                category={category}
                articles={data.categories[category]}
                briefArticleIds={briefArticleIds}
              />
            ))}
          </>
        ) : null}
      </div>
    </main>
  );
}

function EmptyState() {
  return (
    <section className="rounded-lg border border-dashed bg-white p-8">
      <h2 className="text-lg font-semibold tracking-normal">暂无早报数据</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
        配置 Supabase、模型 API 和 cron 后，访问
        <code className="mx-1 rounded bg-muted px-1.5 py-0.5">
          /api/cron/daily-ai-news
        </code>
        可生成第一份早报。
      </p>
    </section>
  );
}
