import { notFound, redirect } from "next/navigation";
import { getArticleById } from "@/lib/db/repositories";

export const dynamic = "force-dynamic";

export default async function ArticlePage({
  params
}: {
  params: { id: string };
}) {
  const article = await getArticleById(params.id);

  if (!article) {
    notFound();
  }

  redirect(article.url);
}
