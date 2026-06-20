import fs from "node:fs/promises";
import path from "node:path";
import type {
  ArticleRow,
  DailyDigestRow,
  DigestWithArticles
} from "@/lib/db/types";
import { getChinesePreview, getChineseReason } from "@/lib/news/display";
import { getRepresentativeArticles } from "@/lib/news/selection";
import {
  CATEGORY_LABELS,
  NEWS_CATEGORIES,
  type NewsCategory
} from "@/lib/news/types";
import { formatDateTime, formatDigestDate } from "@/lib/utils";

export type DailyReport = {
  subject: string;
  html: string;
  notificationHtml: string;
  text: string;
  markdown: string;
  dingTalkMarkdown: string;
};

export function buildDigestWithArticles(
  digest: DailyDigestRow,
  articles: ArticleRow[],
  topArticleIds: string[],
  categoryArticleIds: Record<NewsCategory, string[]>
): DigestWithArticles {
  const byId = new Map(articles.map((article) => [article.id, article]));

  const topArticles = topArticleIds
    .map((id) => byId.get(id))
    .filter(Boolean) as ArticleRow[];

  const categories = NEWS_CATEGORIES.reduce(
    (acc, category) => {
      acc[category] = (categoryArticleIds[category] ?? [])
        .map((id) => byId.get(id))
        .filter(Boolean) as ArticleRow[];
      return acc;
    },
    {} as Record<NewsCategory, ArticleRow[]>
  );

  return {
    digest,
    topArticles,
    categories
  };
}

export function buildDailyReport(data: DigestWithArticles): DailyReport {
  const briefArticles = getRepresentativeArticles(data);
  const briefArticleIds = new Set(briefArticles.map((article) => article.id));
  const titlePrefix = process.env.DINGTALK_BOT_KEYWORD
    ? `${process.env.DINGTALK_BOT_KEYWORD} `
    : "";
  const dateLabel = formatDigestDate(data.digest.digest_date);
  const subject = `${titlePrefix}${dateLabel} 每日 AI 资讯早报`;

  return {
    subject,
    html: renderHtmlReport(data, briefArticles, briefArticleIds, subject),
    notificationHtml: renderBriefNotificationHtml(data, briefArticles, subject),
    text: renderBriefTextReport(data, briefArticles),
    markdown: renderBriefMarkdownReport(data, briefArticles),
    dingTalkMarkdown: renderDingTalkBriefMarkdown(data, briefArticles)
  };
}

export async function writeLatestHtmlSnapshot(data: DigestWithArticles) {
  if (process.env.REPORT_STATIC_HTML_ENABLED === "false") {
    return null;
  }

  if (
    process.env.VERCEL === "1" &&
    process.env.REPORT_STATIC_HTML_ENABLED !== "true"
  ) {
    return null;
  }

  const outputPath =
    process.env.REPORT_STATIC_HTML_PATH ??
    path.join(process.cwd(), "public", "latest.html");
  const report = buildDailyReport(data);

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, report.html, "utf8");

  return outputPath;
}

function renderHtmlReport(
  data: DigestWithArticles,
  briefArticles: ArticleRow[],
  briefArticleIds: Set<string>,
  subject: string
) {
  const generatedAt = formatDateTime(data.digest.generated_at);

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(subject)}</title>
  <style>
    :root{color-scheme:light;--text:#0f172a;--muted:#64748b;--border:#dbe3ef;--soft:#f8fafc;--mark:#fff7ed;--mark-border:#f59e0b;--accent:#2563eb}
    *{box-sizing:border-box}
    body{margin:0;background:#f6f7f9;color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",Arial,sans-serif;line-height:1.6}
    main{max-width:1120px;margin:0 auto;padding:28px 18px 48px}
    header{padding:24px 0 20px;border-bottom:1px solid var(--border);margin-bottom:24px}
    h1{font-size:30px;line-height:1.25;margin:0 0 8px}
    h2{font-size:22px;margin:30px 0 8px}
    h3{font-size:17px;line-height:1.35;margin:10px 0}
    a{color:inherit;text-decoration:none}
    a:hover{text-decoration:underline}
    .muted{color:var(--muted);font-size:14px}
    .brief{padding:0;margin:16px 0 0;list-style:none;border:1px solid var(--border);border-radius:8px;background:#fff;overflow:hidden}
    .brief li{display:grid;grid-template-columns:36px 1fr auto;gap:14px;padding:16px;border-bottom:1px solid var(--border)}
    .brief li:last-child{border-bottom:0}
    .rank{width:32px;height:32px;border-radius:6px;background:#e2e8f0;display:flex;align-items:center;justify-content:center;font-weight:700;color:#334155}
    .meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;color:var(--muted);font-size:13px}
    .tag{display:inline-flex;border-radius:999px;background:#ecfeff;color:#155e75;padding:2px 8px;font-size:12px}
    .score{display:inline-flex;border-radius:999px;border:1px solid #fecdd3;background:#fff1f2;color:#be123c;padding:2px 8px;font-size:12px;font-weight:700}
    .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
    .card{background:#fff;border:1px solid var(--border);border-radius:8px;padding:18px;min-height:260px;display:flex;flex-direction:column}
    .card.in-brief{background:var(--mark);border-color:var(--mark-border)}
    .badge-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    .seen{display:inline-flex;border-radius:999px;background:#fef3c7;color:#92400e;padding:2px 8px;font-size:12px}
    .summary{font-size:14px;color:#334155}
    .reason{border-left:2px solid #fbbf24;padding-left:10px;color:#475569;font-size:14px}
    .button{margin-top:auto;display:inline-flex;align-self:flex-start;border:1px solid var(--border);border-radius:6px;padding:6px 10px;font-size:14px;background:#fff}
    @media (max-width:860px){.grid{grid-template-columns:1fr}.brief li{grid-template-columns:32px 1fr}.brief .score{grid-column:2}}
  </style>
</head>
<body>
  <main>
    <header>
      <h1>每日 AI 资讯早报</h1>
      <div class="muted">${escapeHtml(formatDigestDate(data.digest.digest_date))} · ${data.digest.article_count} 条资讯 · 生成于 ${escapeHtml(generatedAt)}</div>
      ${data.digest.summary ? `<p>${escapeHtml(data.digest.summary)}</p>` : ""}
    </header>

    <section>
      <h2>今日 10 条速览</h2>
      <div class="muted">先看结论，再决定是否打开原文。</div>
      <ol class="brief">
        ${briefArticles
          .map((article, index) => renderBriefItem(article, index))
          .join("")}
      </ol>
    </section>

    <section>
      <h2>今日重点 3 条</h2>
      <div class="grid">
        ${data.topArticles
          .map((article) => renderCard(article, briefArticleIds))
          .join("")}
      </div>
    </section>

    ${NEWS_CATEGORIES.map((category) =>
      renderCategorySection(category, data.categories[category], briefArticleIds)
    ).join("")}
  </main>
</body>
</html>`;
}

function renderBriefItem(article: ArticleRow, index: number) {
  return `<li>
  <div class="rank">${index + 1}</div>
  <div>
    <div class="meta">
      <span class="tag">${escapeHtml(CATEGORY_LABELS[article.category])}</span>
      <span>${escapeHtml(article.source)}</span>
      <span>${escapeHtml(formatDateTime(article.published_at))}</span>
    </div>
    <h3><a href="${escapeAttribute(article.url)}" target="_blank" rel="noreferrer">${escapeHtml(article.title)}</a></h3>
    <div class="summary">${escapeHtml(getChinesePreview(article))}</div>
  </div>
  <span class="score">${article.importance_score}/10</span>
</li>`;
}

function renderCard(article: ArticleRow, briefArticleIds: Set<string>) {
  const appearsInBrief = briefArticleIds.has(article.id);

  return `<article class="card${appearsInBrief ? " in-brief" : ""}">
  <div class="badge-row">
    <span class="tag">${escapeHtml(CATEGORY_LABELS[article.category])}</span>
    <span class="score">${article.importance_score}/10</span>
    ${appearsInBrief ? `<span class="seen">已在速览</span>` : ""}
  </div>
  <h3><a href="${escapeAttribute(article.url)}" target="_blank" rel="noreferrer">${escapeHtml(article.title)}</a></h3>
  <div class="meta">${escapeHtml(article.source)} · ${escapeHtml(formatDateTime(article.published_at))}</div>
  <p class="summary">${escapeHtml(getChinesePreview(article))}</p>
  <p class="reason">${escapeHtml(getChineseReason(article))}</p>
  <a class="button" href="${escapeAttribute(article.url)}" target="_blank" rel="noreferrer">打开原文</a>
</article>`;
}

function renderCategorySection(
  category: NewsCategory,
  articles: ArticleRow[],
  briefArticleIds: Set<string>
) {
  if (articles.length === 0) {
    return "";
  }

  return `<section>
  <h2>${escapeHtml(CATEGORY_LABELS[category])}</h2>
  <div class="muted">${articles.length} 条入选</div>
  <div class="grid">
    ${articles.map((article) => renderCard(article, briefArticleIds)).join("")}
  </div>
</section>`;
}

function renderBriefNotificationHtml(
  data: DigestWithArticles,
  briefArticles: ArticleRow[],
  subject: string
) {
  const reportUrl = getReportUrl();

  return `<!doctype html>
<html lang="zh-CN">
<body style="margin:0;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',Arial,sans-serif;line-height:1.6">
  <main style="max-width:760px;margin:0 auto;padding:24px 16px">
    <h1 style="font-size:24px;line-height:1.3;margin:0 0 8px">${escapeHtml(subject)}</h1>
    <p style="margin:0 0 16px;color:#64748b;font-size:14px">${escapeHtml(formatDigestDate(data.digest.digest_date))} · ${data.digest.article_count} 条资讯 · 生成于 ${escapeHtml(formatDateTime(data.digest.generated_at))}</p>
    ${reportUrl ? `<p style="margin:0 0 18px"><a href="${escapeAttribute(reportUrl)}" style="color:#2563eb">打开完整早报网页</a></p>` : ""}
    <ol style="padding-left:22px;margin:0">
      ${briefArticles
        .map(
          (article) => `<li style="margin:0 0 18px">
            <div style="font-weight:700;font-size:16px">${escapeHtml(article.title)}</div>
            <div style="color:#64748b;font-size:13px">${escapeHtml(CATEGORY_LABELS[article.category])} · ${escapeHtml(article.source)} · ${escapeHtml(formatDateTime(article.published_at))} · ${article.importance_score}/10</div>
            <div style="margin:6px 0;color:#334155">${escapeHtml(getChinesePreview(article))}</div>
            <a href="${escapeAttribute(article.url)}" style="color:#2563eb">打开原文</a>
          </li>`
        )
        .join("")}
    </ol>
  </main>
</body>
</html>`;
}

function renderBriefTextReport(
  data: DigestWithArticles,
  briefArticles: ArticleRow[]
) {
  const lines = [
    `每日 AI 资讯早报`,
    `${formatDigestDate(data.digest.digest_date)} · ${data.digest.article_count} 条资讯`,
    `生成于 ${formatDateTime(data.digest.generated_at)}`,
    "",
    "今日 10 条速览"
  ];

  briefArticles.forEach((article, index) => {
    lines.push(
      `${index + 1}. [${CATEGORY_LABELS[article.category]}] ${article.title}`,
      `   来源：${article.source} · ${formatDateTime(article.published_at)} · 评分 ${article.importance_score}/10`,
      `   ${getChinesePreview(article)}`,
      `   原文：${article.url}`
    );
  });

  const reportUrl = getReportUrl();
  if (reportUrl) {
    lines.push("", `完整早报：${reportUrl}`);
  }

  return lines.join("\n");
}

function renderBriefMarkdownReport(
  data: DigestWithArticles,
  briefArticles: ArticleRow[]
) {
  const lines = [
    `# 每日 AI 资讯早报`,
    `**${formatDigestDate(data.digest.digest_date)}** · ${data.digest.article_count} 条资讯`,
    `生成于 ${formatDateTime(data.digest.generated_at)}`,
    "",
    `## 今日 10 条速览`
  ];

  briefArticles.forEach((article, index) => {
    lines.push(
      `${index + 1}. **[${CATEGORY_LABELS[article.category]}] ${article.title}**`,
      `   ${article.source} · ${formatDateTime(article.published_at)} · ${article.importance_score}/10`,
      `   ${getChinesePreview(article)}`,
      `   [原文链接](${article.url})`,
      ""
    );
  });

  const reportUrl = getReportUrl();
  if (reportUrl) {
    lines.push(`完整早报：${reportUrl}`);
  }

  return lines.join("\n");
}

function renderDingTalkBriefMarkdown(
  data: DigestWithArticles,
  briefArticles: ArticleRow[]
) {
  const keyword = process.env.DINGTALK_BOT_KEYWORD ?? "AI资讯";
  const lines = [
    `**${keyword} · ${briefArticles.length}条速览**`,
    formatDigestDate(data.digest.digest_date),
    ""
  ];

  briefArticles.forEach((article, index) => {
    if (index > 0) {
      lines.push("---");
    }

    lines.push(
      `**${String(index + 1).padStart(2, "0")}｜${formatDingTalkDate(article.published_at)}｜${article.importance_score}分**`,
      "",
      `> ${compactDingTalkSummary(article)}`,
      "",
      `[原文链接](${article.url})`,
      ""
    );
  });

  const reportUrl = getReportUrl();
  if (reportUrl) {
    lines.push(`[完整早报](${reportUrl})`);
  }

  return lines.join("\n");
}

function compactDingTalkSummary(article: ArticleRow) {
  return getChinesePreview(article)
    .replace(/\s+/g, " ")
    .replace(/^\s*[-:：]\s*/, "")
    .trim()
    .slice(0, 110);
}

function formatDingTalkDate(value?: string | null) {
  if (!value) {
    return "未知时间";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "未知时间";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function escapeHtml(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttribute(value: string) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}

function getReportUrl() {
  const configured =
    process.env.REPORT_PUBLIC_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return "";
}
