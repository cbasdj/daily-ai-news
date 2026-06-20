import type { ArticleRow } from "@/lib/db/types";
import type { NewsCategory } from "@/lib/news/types";
import { CATEGORY_LABELS } from "@/lib/news/types";
import { NewsCard } from "@/components/news-card";

export function NewsSection({
  category,
  articles,
  briefArticleIds = []
}: {
  category: NewsCategory;
  articles: ArticleRow[];
  briefArticleIds?: string[];
}) {
  if (articles.length === 0) {
    return null;
  }

  const briefArticleIdSet = new Set(briefArticleIds);

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-normal">
            {CATEGORY_LABELS[category]}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {articles.length} 条入选
          </p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {articles.map((article) => (
          <NewsCard
            key={article.id}
            article={article}
            compact
            appearsInBrief={briefArticleIdSet.has(article.id)}
          />
        ))}
      </div>
    </section>
  );
}
