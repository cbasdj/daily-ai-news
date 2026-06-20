import { Clock } from "lucide-react";
import type { ArticleRow } from "@/lib/db/types";
import { getChinesePreview } from "@/lib/news/display";
import { CATEGORY_LABELS } from "@/lib/news/types";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScoreBadge } from "@/components/score-badge";

export function BriefList({ articles }: { articles: ArticleRow[] }) {
  if (articles.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-normal">
          今日 10 条速览
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          先看结论，再决定是否打开原文
        </p>
      </div>
      <ol className="divide-y rounded-lg border bg-white">
        {articles.map((article, index) => (
          <li key={article.id} className="grid gap-3 p-4 md:grid-cols-[2rem_1fr_auto]">
            <div className="flex size-8 items-center justify-center rounded-md bg-slate-100 text-sm font-semibold text-slate-700">
              {index + 1}
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{CATEGORY_LABELS[article.category]}</Badge>
                <span className="text-xs text-muted-foreground">{article.source}</span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="size-3.5" />
                  {formatDateTime(article.published_at)}
                </span>
              </div>
              <a
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className="block text-base font-semibold leading-6 hover:underline"
              >
                {article.title}
              </a>
              <p className="text-sm leading-6 text-slate-700">
                {getChinesePreview(article)}
              </p>
            </div>
            <div className="md:justify-self-end">
              <ScoreBadge score={article.importance_score} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
