import type { RawNewsItem } from "@/lib/news/types";

const DEFAULT_TRACKED_KEYWORDS = [
  "agent",
  "workflow",
  "open source",
  "open-source",
  "model release",
  "new model",
  "speech",
  "voice",
  "audio",
  "tts",
  "text-to-speech",
  "asr",
  "speech-to-text",
  "automatic speech recognition",
  "voice agent",
  "voice clone",
  "voice cloning",
  "speaker diarization",
  "speech synthesis",
  "real-time transcription",
  "开源",
  "工作流",
  "模型发布",
  "语音",
  "音频",
  "语音识别",
  "语音合成",
  "语音大模型",
  "语音智能体",
  "声音克隆",
  "声纹",
  "转写",
  "同传",
  "实时转录",
  "下架",
  "停止"
];

const DEFAULT_EXCLUDE_KEYWORDS = [
  "pumpfun",
  "pump.fun",
  "meme coin",
  "memecoin",
  "solana trading",
  "crypto trading",
  "sniper bot",
  "auto-sell",
  "airdrop",
  "casino",
  "博彩",
  "擦边",
  "币圈",
  "土狗",
  "撸空投"
];

const EVENT_TERMS = [
  "launch",
  "launched",
  "release",
  "released",
  "update",
  "updated",
  "upgrade",
  "upgraded",
  "deprecated",
  "shutdown",
  "shut down",
  "removed",
  "pulled",
  "suspended",
  "下架",
  "停止",
  "暂停",
  "发布",
  "上线",
  "更新",
  "升级",
  "调整"
];

export function getTrackedKeywords() {
  const configured = process.env.AI_NEWS_TRACKED_KEYWORDS;

  if (!configured) {
    return DEFAULT_TRACKED_KEYWORDS;
  }

  return configured
    .split(",")
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);
}

export function getInterestBoost(item: RawNewsItem) {
  const haystack = buildHaystack(item);
  if (shouldExcludeItem(item)) {
    return -100;
  }

  const trackedHit = getTrackedKeywords().some((keyword) =>
    haystack.includes(keyword)
  );
  const eventHit = EVENT_TERMS.some((term) => haystack.includes(term));
  let boost = 0;

  if (trackedHit) {
    boost += 4;
  }

  if (eventHit) {
    boost += 1;
  }

  if (trackedHit && eventHit) {
    boost += 2;
  }

  return boost;
}

export function getEffectiveSourceScore(item: RawNewsItem) {
  return (item.sourceScore ?? 5) + getInterestBoost(item);
}

export function shouldExcludeItem(item: RawNewsItem) {
  const haystack = buildHaystack(item);
  return getExcludeKeywords().some((keyword) => haystack.includes(keyword));
}

export function getExcludeKeywords() {
  const configured = process.env.AI_NEWS_EXCLUDE_KEYWORDS;

  if (!configured) {
    return DEFAULT_EXCLUDE_KEYWORDS;
  }

  return configured
    .split(",")
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);
}

function buildHaystack(item: RawNewsItem) {
  return `${item.title} ${item.url} ${item.summary ?? ""} ${
    item.content ?? ""
  } ${item.tags?.join(" ") ?? ""}`.toLowerCase();
}
