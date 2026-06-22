import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { runDailyAiNewsJob } from "@/lib/news/digest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const enabled =
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_MANUAL_REGENERATE === "true";

  if (!enabled) {
    return NextResponse.json(
      { ok: false, error: "Manual regeneration is disabled." },
      { status: 403 }
    );
  }

  try {
    const result = await runDailyAiNewsJob();
    revalidatePath("/");

    return NextResponse.json({
      ok: true,
      ...result
    });
  } catch (error) {
    console.error("manual regenerate failed", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}
