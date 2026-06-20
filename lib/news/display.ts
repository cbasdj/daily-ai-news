import type { ArticleRow } from "@/lib/db/types";

const CJK_PATTERN = /[\u3400-\u9fff]/;

export function getChinesePreview(article: ArticleRow) {
  if (hasChinese(article.ai_summary)) {
    return article.ai_summary;
  }

  return buildChinesePreview(article);
}

export function getChineseReason(article: ArticleRow) {
  if (hasChinese(article.recommendation_reason)) {
    return article.recommendation_reason;
  }

  if (article.category === "open_source") {
    return "推荐关注：这是新的开源项目或开发者工具，可能影响 AI 应用开发、自动化流程或工程效率。";
  }

  if (article.category === "product_model") {
    return "推荐关注：这是模型、产品或平台动态，可能影响工具选型、使用成本或后续技术路线。";
  }

  if (article.category === "paper") {
    return "推荐关注：这是研究进展补充，可用于了解新方法、新评测或未来技术方向。";
  }

  return "推荐关注：这是 AI、计算机或互联网行业动态，有助于快速判断今天值得知道的变化。";
}

function buildChinesePreview(article: ArticleRow) {
  const title = cleanTitle(article.title);

  if (article.source === "GitHub") {
    return `GitHub 新项目「${title}」进入今日关注，可能与 AI 工具、agent、workflow 或开发者效率有关。`;
  }

  if (article.source === "Hugging Face Models") {
    return `Hugging Face 模型「${title}」出现新动态，建议关注其任务类型、热度和可用场景。`;
  }

  if (article.source === "Hacker News") {
    return `海外开发者社区正在讨论「${title}」，可作为判断新工具或技术事件热度的参考。`;
  }

  if (article.category === "open_source") {
    return `开源项目「${title}」值得留意，可能带来新的 AI 开发工具、自动化流程或工程实践。`;
  }

  if (article.category === "product_model") {
    return `模型或产品动态「${title}」值得关注，可能影响 AI 工具选择、能力边界或使用成本。`;
  }

  if (article.category === "paper") {
    return `研究动态「${title}」被收录，可用于了解新方法、评测方向或技术趋势。`;
  }

  return `行业动态「${title}」值得快速了解，可能影响 AI、计算机或互联网领域的近期判断。`;
}

function hasChinese(value?: string | null) {
  return Boolean(value && CJK_PATTERN.test(value));
}

function cleanTitle(title: string) {
  return title
    .replace(/^GitHub 新项目：/, "")
    .replace(/^Hugging Face 模型：/, "")
    .replace(/^Show HN:\s*/i, "")
    .trim();
}
