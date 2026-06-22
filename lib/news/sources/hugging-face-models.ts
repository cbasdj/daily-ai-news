import { fetchWithTimeout } from "@/lib/news/fetch-timeout";
import type { NewsSource, RawNewsItem } from "@/lib/news/types";
import { safeIsoDate, truncateText } from "@/lib/news/text";

type HuggingFaceModel = {
  id?: string;
  modelId?: string;
  author?: string;
  createdAt?: string;
  lastModified?: string;
  likes?: number;
  downloads?: number;
  pipeline_tag?: string;
  tags?: string[];
};

export const huggingFaceModelsSource: NewsSource = {
  name: "hugging-face-models",
  async fetch() {
    const audioLimit = Number(process.env.HF_AUDIO_MODEL_LIMIT ?? 12);
    const modelRequests = [
      fetchModels("createdAt", "text-generation", 12),
      fetchModels("likes", undefined, 8),
      fetchModels("createdAt", "automatic-speech-recognition", audioLimit),
      fetchModels("createdAt", "text-to-speech", audioLimit),
      fetchModels("createdAt", "audio-to-audio", Math.ceil(audioLimit / 2)),
      fetchModels("createdAt", "audio-classification", Math.ceil(audioLimit / 2)),
      fetchModels("likes", "automatic-speech-recognition", 6),
      fetchModels("likes", "text-to-speech", 6)
    ];
    const results = await Promise.allSettled(modelRequests);

    const models = results.flatMap((result) =>
      result.status === "fulfilled" ? result.value : []
    );
    const seen = new Set<string>();

    return models
      .filter((model) => {
        const id = getModelId(model);
        if (!id || seen.has(id)) {
          return false;
        }

        seen.add(id);
        return true;
      })
      .map(mapModel)
      .slice(0, Number(process.env.HF_MODEL_LIMIT ?? 12));
  }
};

async function fetchModels(
  sort: "createdAt" | "likes" | "downloads",
  filter: string | undefined,
  limit: number
) {
  const url = new URL("https://huggingface.co/api/models");
  url.searchParams.set("sort", sort);
  url.searchParams.set("direction", "-1");
  url.searchParams.set("limit", String(limit));

  if (filter) {
    url.searchParams.set("filter", filter);
  }

  const response = await fetchWithTimeout(url, {
    headers: {
      "user-agent": "Daily AI News MVP/0.1"
    },
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Hugging Face models returned ${response.status}`);
  }

  return response.json() as Promise<HuggingFaceModel[]>;
}

function mapModel(model: HuggingFaceModel): RawNewsItem {
  const modelId = getModelId(model);
  const likes = model.likes ?? 0;
  const downloads = model.downloads ?? 0;
  const summary = [
    model.pipeline_tag ? `task: ${model.pipeline_tag}` : null,
    `${likes} likes`,
    `${downloads} downloads`,
    model.tags?.length ? `tags: ${model.tags.slice(0, 10).join(", ")}` : null
  ]
    .filter(Boolean)
    .join(" · ");

  const isAudio = isAudioPipeline(model.pipeline_tag, model.tags);

  return {
    title: `Hugging Face 模型：${modelId}`,
    url: `https://huggingface.co/${modelId}`,
    source: "Hugging Face Models",
    publishedAt: safeIsoDate(model.createdAt ?? model.lastModified),
    author: model.author ?? modelId?.split("/")[0] ?? null,
    summary: truncateText(summary, 800),
    content: truncateText(summary, 1400),
    categoryHint: "product_model",
    tags: [
      "hugging-face",
      "model",
      ...(isAudio ? ["speech", "audio"] : []),
      ...(model.tags ?? [])
    ],
    sourceScore: Math.min(
      10,
      5 + (isAudio ? 2 : 0) + Math.floor(Math.log10(likes + 1) * 2)
    )
  };
}

function getModelId(model: HuggingFaceModel) {
  return model.modelId ?? model.id ?? "";
}

function isAudioPipeline(pipeline?: string, tags: string[] = []) {
  const haystack = `${pipeline ?? ""} ${tags.join(" ")}`.toLowerCase();
  return [
    "speech",
    "audio",
    "voice",
    "text-to-speech",
    "automatic-speech-recognition",
    "speech-to-text",
    "audio-to-audio",
    "audio-classification",
    "diarization",
    "tts",
    "asr"
  ].some((term) => haystack.includes(term));
}
