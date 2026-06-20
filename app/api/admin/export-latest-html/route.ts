import { NextResponse } from "next/server";
import { getLatestDigestWithArticles } from "@/lib/db/repositories";
import { writeLatestHtmlSnapshot } from "@/lib/news/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const enabled =
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_MANUAL_REGENERATE === "true";

  if (!enabled) {
    return NextResponse.json(
      { ok: false, error: "Manual export is disabled." },
      { status: 403 }
    );
  }

  const data = await getLatestDigestWithArticles();

  if (!data) {
    return NextResponse.json(
      { ok: false, error: "No digest found." },
      { status: 404 }
    );
  }

  try {
    const htmlSnapshotPath = await writeLatestHtmlSnapshot(data);

    return NextResponse.json({
      ok: true,
      htmlSnapshotPath
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}
