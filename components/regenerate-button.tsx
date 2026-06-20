"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RegenerateButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function regenerate() {
    setError(null);

    startTransition(async () => {
      const response = await fetch("/api/admin/regenerate", {
        method: "POST"
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "重新生成失败");
        return;
      }

      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={regenerate}
        disabled={isPending}
      >
        <RefreshCw className={isPending ? "animate-spin" : undefined} />
        {isPending ? "生成中..." : "重新生成"}
      </Button>
      {error ? (
        <p className="max-w-56 text-right text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
