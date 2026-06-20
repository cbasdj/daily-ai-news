import crypto from "node:crypto";
import type { DailyReport } from "@/lib/news/report";

export type NotificationResult = {
  channel: string;
  ok: boolean;
  error?: string;
};

export async function sendDailyReportNotifications(report: DailyReport) {
  const senders = [
    sendDingTalkBot,
    sendResendEmail,
    sendWechatWorkBot,
    sendPushPlus,
    sendServerChan
  ];
  const results: NotificationResult[] = [];

  for (const sender of senders) {
    const result = await sender(report);
    if (result) {
      results.push(result);
    }
  }

  return results;
}

async function sendResendEmail(
  report: DailyReport
): Promise<NotificationResult | null> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.REPORT_EMAIL_FROM;
  const to = splitRecipients(process.env.REPORT_EMAIL_TO);

  if (!apiKey || !from || to.length === 0) {
    return null;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        from,
        to,
        subject: report.subject,
        html: report.notificationHtml,
        text: report.text
      }),
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    return { channel: "email:resend", ok: true };
  } catch (error) {
    return {
      channel: "email:resend",
      ok: false,
      error: stringifyError(error)
    };
  }
}

async function sendDingTalkBot(
  report: DailyReport
): Promise<NotificationResult | null> {
  const webhook = process.env.DINGTALK_BOT_WEBHOOK_URL;

  if (!webhook) {
    return null;
  }

  try {
    const response = await fetch(buildDingTalkWebhookUrl(webhook), {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        msgtype: "markdown",
        markdown: {
          title: process.env.DINGTALK_BOT_KEYWORD ?? "AI资讯",
          text: truncateMarkdown(
            report.dingTalkMarkdown,
            Number(process.env.DINGTALK_MARKDOWN_MAX_LENGTH ?? 4500),
            "内容较长，已截断，请打开完整早报网页。"
          )
        }
      }),
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const data = (await response.json()) as { errcode?: number; errmsg?: string };
    if (data.errcode && data.errcode !== 0) {
      throw new Error(data.errmsg ?? `DingTalk returned ${data.errcode}`);
    }

    return { channel: "dingtalk-bot", ok: true };
  } catch (error) {
    return {
      channel: "dingtalk-bot",
      ok: false,
      error: stringifyError(error)
    };
  }
}

async function sendWechatWorkBot(
  report: DailyReport
): Promise<NotificationResult | null> {
  const webhook =
    process.env.WECHAT_WORK_BOT_WEBHOOK_URL ?? process.env.WECHAT_WEBHOOK_URL;

  if (!webhook) {
    return null;
  }

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        msgtype: "markdown",
        markdown: {
          content: truncateMarkdown(
            report.markdown,
            Number(process.env.WECHAT_MARKDOWN_MAX_LENGTH ?? 3500),
            "内容较长，已截断，请查看网页完整早报。"
          )
        }
      }),
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const data = (await response.json()) as { errcode?: number; errmsg?: string };
    if (data.errcode && data.errcode !== 0) {
      throw new Error(data.errmsg ?? `WeChat returned ${data.errcode}`);
    }

    return { channel: "wechat-work-bot", ok: true };
  } catch (error) {
    return {
      channel: "wechat-work-bot",
      ok: false,
      error: stringifyError(error)
    };
  }
}

async function sendPushPlus(
  report: DailyReport
): Promise<NotificationResult | null> {
  const token = process.env.PUSHPLUS_TOKEN;

  if (!token) {
    return null;
  }

  try {
    const response = await fetch("https://www.pushplus.plus/send", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        token,
        title: report.subject,
        content: report.notificationHtml,
        template: "html"
      }),
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const data = (await response.json()) as { code?: number; msg?: string };
    if (data.code && data.code !== 200) {
      throw new Error(data.msg ?? `PushPlus returned ${data.code}`);
    }

    return { channel: "wechat:pushplus", ok: true };
  } catch (error) {
    return {
      channel: "wechat:pushplus",
      ok: false,
      error: stringifyError(error)
    };
  }
}

async function sendServerChan(
  report: DailyReport
): Promise<NotificationResult | null> {
  const sendKey = process.env.SERVERCHAN_SENDKEY;

  if (!sendKey) {
    return null;
  }

  try {
    const formData = new URLSearchParams({
      title: report.subject,
      desp: report.markdown
    });
    const response = await fetch(`https://sctapi.ftqq.com/${sendKey}.send`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded"
      },
      body: formData.toString(),
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const data = (await response.json()) as { code?: number; message?: string };
    if (data.code && data.code !== 0) {
      throw new Error(data.message ?? `ServerChan returned ${data.code}`);
    }

    return { channel: "wechat:serverchan", ok: true };
  } catch (error) {
    return {
      channel: "wechat:serverchan",
      ok: false,
      error: stringifyError(error)
    };
  }
}

function splitRecipients(value?: string) {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function stringifyError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function truncateMarkdown(value: string, maxLength: number, suffix: string) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, Math.max(0, maxLength - suffix.length - 4))}\n\n${suffix}`;
}

function buildDingTalkWebhookUrl(webhook: string) {
  const secret = process.env.DINGTALK_BOT_SECRET;

  if (!secret) {
    return webhook;
  }

  const timestamp = Date.now().toString();
  const sign = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}\n${secret}`)
    .digest("base64");
  const url = new URL(webhook);
  url.searchParams.set("timestamp", timestamp);
  url.searchParams.set("sign", sign);

  return url.toString();
}
