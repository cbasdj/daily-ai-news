import { inferCategory, isNewsCategory } from "@/lib/news/categories";
import type { PreparedNewsItem } from "@/lib/news/dedupe";
import { getInterestBoost } from "@/lib/news/interests";
import type { EnrichedNewsItem, NewsCategory } from "@/lib/news/types";
import { firstMeaningfulText, truncateText } from "@/lib/news/text";

type ModelSummary = {
  id: string;
  category: NewsCategory;
  summary: string;
  reason: string;
  importanceScore: number;
};

type ChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

type ModelConfig = {
  name: "primary" | "fallback";
  baseUrl: string;
  apiKey: string;
  model: string;
};

export async function enrichNewsItems(
  items: PreparedNewsItem[]
): Promise<EnrichedNewsItem[]> {
  const fallback = items.map(fallbackEnrichment);
  const configs = getModelConfigs();

  if (configs.length === 0) {
    return fallback;
  }

  for (const config of configs) {
    try {
      const modelSummaries = await summarizeWithModelInBatches(items, config);
      const byId = new Map(modelSummaries.map((item) => [item.id, item]));
      console.info(
        `${config.name} AI summary succeeded with ${modelSummaries.length}/${items.length} items.`
      );

      return fallback.map((item) => {
        const modelItem = byId.get(item.contentHash);
        if (!modelItem) {
          return item;
        }

        return {
          ...item,
          category: modelItem.category,
          aiSummary: truncateText(modelItem.summary, 360),
          recommendationReason: truncateText(modelItem.reason, 260),
          importanceScore: clampScore(modelItem.importanceScore)
        };
      });
    } catch (error) {
      console.error(`${config.name} AI summary failed.`, error);
    }
  }

  console.error("All AI summary providers failed, using local Chinese summaries.");
  return fallback;
}

async function summarizeWithModelInBatches(
  items: PreparedNewsItem[],
  config: ModelConfig
) {
  const batchSize = Math.max(
    1,
    Number(process.env.AI_SUMMARY_BATCH_SIZE ?? 6)
  );
  const batches: PreparedNewsItem[][] = [];

  for (let index = 0; index < items.length; index += batchSize) {
    batches.push(items.slice(index, index + batchSize));
  }

  const batchResults = await Promise.allSettled(
    batches.map((batch) => summarizeWithModel(batch, config))
  );
  const summaries = batchResults.flatMap((result, index) => {
    if (result.status === "fulfilled") {
      return result.value;
    }

    const batch = batches[index];
    console.error(
      `${config.name} AI summary batch failed at ${index * batchSize}-${
        index * batchSize + batch.length
      }.`,
      result.reason
    );
    return [];
  });

  if (summaries.length === 0) {
    throw new Error(`${config.name} AI summary returned no usable summaries.`);
  }

  return summaries;
}

function getModelConfigs() {
  const configs: ModelConfig[] = [];
  const primary = toModelConfig("primary", {
    baseUrl: process.env.AI_API_BASE_URL ?? "https://api.openai.com/v1",
    apiKey: process.env.AI_API_KEY,
    model: process.env.AI_MODEL
  });
  const fallback = toModelConfig("fallback", {
    baseUrl:
      process.env.FALLBACK_AI_API_BASE_URL ??
      process.env.AI_API_BASE_URL ??
      "https://api.openai.com/v1",
    apiKey: process.env.FALLBACK_AI_API_KEY,
    model: process.env.FALLBACK_AI_MODEL
  });

  if (primary) {
    configs.push(primary);
  }

  if (fallback) {
    configs.push(fallback);
  }

  return configs;
}

function toModelConfig(
  name: ModelConfig["name"],
  config: {
    baseUrl: string;
    apiKey?: string;
    model?: string;
  }
): ModelConfig | null {
  if (
    !config.apiKey ||
    !config.model ||
    config.apiKey === "your-model-api-key" ||
    config.model === "your-model-name"
  ) {
    return null;
  }

  return {
    name,
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    model: config.model
  };
}

async function summarizeWithModel(items: PreparedNewsItem[], config: ModelConfig) {
  const endpoint = `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS ?? 45000);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  const payload: Record<string, unknown> = {
    model: config.model,
    temperature: 0.2,
    max_tokens: Number(process.env.AI_SUMMARY_MAX_TOKENS ?? 2400),
    messages: [
      {
        role: "system",
        content:
          "你是资深 AI、计算机和互联网行业编辑。请用简洁中文为每日早报筛选、分类和摘要，优先突出产品/模型发布、语音/音频 AI、ASR/TTS/Voice Agent、下架/停止、开源项目、重大融资/政策/公司动态、开发者工具和 workflow 变化。只返回合法 JSON，不要输出 Markdown。"
      },
      {
        role: "user",
        content: buildPrompt(items)
      }
    ]
  };

  if (process.env.AI_USE_JSON_RESPONSE_FORMAT === "true") {
    payload.response_format = { type: "json_object" };
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Model API returned ${response.status}: ${truncateText(body, 500)}`
      );
    }

    const data = (await response.json()) as ChatCompletionResponse;
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("Model API returned no content.");
    }

    return parseModelSummaries(content);
  } finally {
    clearTimeout(timeout);
  }
}

function buildPrompt(items: PreparedNewsItem[]) {
  const compactItems = items.map((item) => ({
    id: item.contentHash,
    title: item.title,
    source: item.source,
    publishedAt: item.publishedAt,
    url: item.url,
    categoryHint: item.categoryHint ?? null,
    text: truncateText(firstMeaningfulText(item.content, item.summary), 1600)
  }));

  return JSON.stringify({
    task:
      "基于每条资讯的 text 字段做中文编辑总结，不要照抄标题，不要写通用模板。无论原文是什么语言，summary 和 reason 都必须用中文。summary 用一句话说清楚具体发生了什么、涉及谁、有什么影响；reason 说明为什么中国读者需要知道。分类只能是 product_model、paper、open_source、industry。评分 1-10，10 表示今天最值得关注。",
    outputSchema: {
      items: [
        {
          id: "输入中的 id",
          category: "product_model | paper | open_source | industry",
          summary: "不超过 120 个中文字，说明发生了什么和为什么重要",
          reason: "不超过 80 个中文字，说明推荐给读者的理由",
          importanceScore: "1 到 10 的整数"
        }
      ]
    },
    items: compactItems
  });
}

function parseModelSummaries(content: string): ModelSummary[] {
  const jsonText = extractJsonObject(content);
  const parsed = JSON.parse(jsonText) as {
    items?: Array<Record<string, unknown>>;
  };

  if (!Array.isArray(parsed.items)) {
    return [];
  }

  return parsed.items
    .map((item) => {
      const id = typeof item.id === "string" ? item.id : "";
      const rawCategory =
        typeof item.category === "string" ? item.category : "industry";
      const category = isNewsCategory(rawCategory) ? rawCategory : "industry";
      const summary = typeof item.summary === "string" ? item.summary : "";
      const reason = typeof item.reason === "string" ? item.reason : "";
      const importanceScore =
        typeof item.importanceScore === "number"
          ? item.importanceScore
          : Number(item.importanceScore);

      if (!id || !summary || !reason) {
        return null;
      }

      return {
        id,
        category,
        summary,
        reason,
        importanceScore: clampScore(importanceScore)
      };
    })
    .filter(Boolean) as ModelSummary[];
}

function extractJsonObject(content: string) {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Model output did not contain a JSON object.");
  }

  return content.slice(start, end + 1);
}

function fallbackEnrichment(item: PreparedNewsItem): EnrichedNewsItem {
  const category = inferCategory(item);

  return {
    ...item,
    category,
    aiSummary: buildLocalChineseSummary(item, category),
    recommendationReason: buildFallbackReason(category, item.source),
    importanceScore: estimateImportance(item)
  };
}

function buildLocalChineseSummary(item: PreparedNewsItem, category: NewsCategory) {
  const title = item.title.replace(/^GitHub 新项目：/, "");
  const baseText = firstMeaningfulText(item.summary, item.content);

  if (item.source === "GitHub") {
    return truncateText(
      `GitHub 新开源项目「${title}」进入今日关注列表。它可能涉及 AI 工具、agent、workflow 或开发者基础设施，适合快速判断是否值得试用、收藏或进一步评估。`,
      220
    );
  }

  if (item.source === "Hugging Face Models") {
    return truncateText(
      `Hugging Face 出现模型「${title.replace(/^Hugging Face 模型：/, "")}」。建议关注它的任务类型、热度和适用场景，判断是否对模型选型或应用开发有参考价值。`,
      220
    );
  }

  if (item.source === "Hacker News") {
    return truncateText(
      `Hacker News 正在讨论「${title}」。这类内容能反映海外开发者社区对新工具、产品变化或技术事件的即时反馈。`,
      220
    );
  }

  if (category === "paper") {
    return truncateText(
      `新论文或研究动态「${title}」被收录。它可能提供新的方法、评测或数据集，适合作为技术趋势补充阅读。`,
      220
    );
  }

  if (baseText) {
    return truncateText(
      `来自 ${item.source} 的重要动态「${title}」。该消息与 AI、计算机或互联网行业变化有关，建议结合原文确认细节和影响范围。`,
      220
    );
  }

  return truncateText(
    `来自 ${item.source} 的重要动态「${title}」，建议打开原文了解具体变化。`,
    220
  );
}

function buildFallbackReason(category: NewsCategory, source: string) {
  if (category === "paper") {
    return `来自 ${source}，适合跟踪新的研究方向和技术细节。`;
  }

  if (category === "open_source") {
    return `来自 ${source}，可能影响开发者工具链或工程实践。`;
  }

  if (category === "product_model") {
    return `来自 ${source}，可能影响模型选型、产品路线或 API 使用。`;
  }

  return `来自 ${source}，有助于判断 AI 行业趋势和商业动向。`;
}

function estimateImportance(item: PreparedNewsItem) {
  const sourceScore = item.sourceScore ?? 5;
  const recentBoost =
    Date.now() - new Date(item.publishedAt).getTime() < 36 * 60 * 60 * 1000
      ? 1
      : 0;
  return clampScore(
    Math.round(sourceScore + recentBoost + getInterestBoost(item))
  );
}

function clampScore(value: number) {
  if (!Number.isFinite(value)) {
    return 5;
  }

  return Math.max(1, Math.min(10, Math.round(value)));
}
