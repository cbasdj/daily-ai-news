import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateTime(value?: string | null) {
  if (!value) {
    return "未知时间";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "未知时间";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: getDisplayTimeZone(),
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

export function formatDigestDate(value?: string | null) {
  if (!value) {
    return "今日";
  }

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: getDisplayTimeZone(),
    dateStyle: "full"
  }).format(date);
}

function getDisplayTimeZone() {
  return process.env.DIGEST_TIME_ZONE ?? "Asia/Shanghai";
}
