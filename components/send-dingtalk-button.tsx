"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SendDingTalkButton() {
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function send() {
    setStatus("idle");
    setMessage(null);

    startTransition(async () => {
      const response = await fetch("/api/admin/send-latest-report", {
        method: "POST"
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        notifications?: Array<{
          channel: string;
          ok: boolean;
          error?: string;
        }>;
      };

      const dingTalkResult = payload.notifications?.find(
        (item) => item.channel === "dingtalk-bot"
      );

      if (!response.ok || !payload.ok || dingTalkResult?.ok === false) {
        setStatus("error");
        setMessage(dingTalkResult?.error ?? payload.error ?? "发送失败");
        return;
      }

      setStatus("sent");
      setMessage("已发送");
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={send}
        disabled={isPending}
      >
        <Send />
        {isPending ? "发送中..." : "发送钉钉"}
      </Button>
      {message ? (
        <p
          className={
            status === "error"
              ? "max-w-56 text-right text-xs text-destructive"
              : "text-right text-xs text-muted-foreground"
          }
          role="status"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
