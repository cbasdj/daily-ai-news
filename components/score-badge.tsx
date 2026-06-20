import { Badge } from "@/components/ui/badge";

export function ScoreBadge({ score }: { score: number }) {
  const variant = score >= 8 ? "rose" : score >= 6 ? "amber" : "emerald";

  return (
    <Badge variant={variant} className="shrink-0">
      {score}/10
    </Badge>
  );
}
