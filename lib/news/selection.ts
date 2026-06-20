import type { ArticleRow, DigestWithArticles } from "@/lib/db/types";

export function getRepresentativeArticles(
  data: DigestWithArticles,
  limit = 10
) {
  const byId = new Map<string, ArticleRow>();

  for (const article of data.topArticles) {
    byId.set(article.id, article);
  }

  for (const articles of Object.values(data.categories)) {
    for (const article of articles) {
      byId.set(article.id, article);
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => {
      const scoreDiff = b.importance_score - a.importance_score;
      if (scoreDiff !== 0) {
        return scoreDiff;
      }

      return (
        new Date(b.published_at ?? 0).getTime() -
        new Date(a.published_at ?? 0).getTime()
      );
    })
    .slice(0, limit);
}
