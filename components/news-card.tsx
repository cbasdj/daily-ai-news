import { Clock, ExternalLink } from "lucide-react";
import type { ArticleRow } from "@/lib/db/types";
import { getChinesePreview, getChineseReason } from "@/lib/news/display";
import { CATEGORY_LABELS } from "@/lib/news/types";
import { cn, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { ScoreBadge } from "@/components/score-badge";

export function NewsCard({
  article,
  compact = false,
  appearsInBrief = false
}: {
  article: ArticleRow;
  compact?: boolean;
  appearsInBrief?: boolean;
}) {
  const preview = getChinesePreview(article);
  const reason = getChineseReason(article);

  return (
    <Card
      className={cn(
        "flex h-full flex-col overflow-hidden border-slate-200 bg-white/95",
        appearsInBrief &&
          "border-amber-300 bg-amber-50/70 shadow-[0_0_0_1px_rgba(245,158,11,0.18)]"
      )}
    >
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{CATEGORY_LABELS[article.category]}</Badge>
          <ScoreBadge score={article.importance_score} />
          {appearsInBrief ? (
            <Badge className="border-amber-200 bg-amber-100 text-amber-900 hover:bg-amber-100">
              已在速览
            </Badge>
          ) : null}
        </div>
        <CardTitle className="text-balance text-lg leading-6">
          <a
            href={article.url}
            target="_blank"
            rel="noreferrer"
            className="hover:underline"
          >
            {article.title}
          </a>
        </CardTitle>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>{article.source}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />
            {formatDateTime(article.published_at)}
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex-1 space-y-3">
        <p className="text-sm leading-6 text-slate-700">{preview}</p>
        {!compact ? (
          <p className="border-l-2 border-amber-300 pl-3 text-sm leading-6 text-slate-600">
            {reason}
          </p>
        ) : null}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <a href={article.url} target="_blank" rel="noreferrer">
            <ExternalLink />
            打开原文
          </a>
        </Button>
      </CardFooter>
    </Card>
  );
}
