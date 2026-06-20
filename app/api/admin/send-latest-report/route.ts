import { NextResponse } from "next/server";
import { getLatestDigestWithArticles } from "@/lib/db/repositories";
import { sendDailyReportNotifications } from "@/lib/notifications/report";
import { buildDailyReport } from "@/lib/news/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const enabled =
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_MANUAL_REGENERATE === "true";

  if (!enabled) {
    return NextResponse.json(
      { ok: false, error: "Manual report sending is disabled." },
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

  const report = buildDailyReport(data);
  const notifications = await sendDailyReportNotifications(report);

  return NextResponse.json({
    ok: notifications.every((item) => item.ok),
    notifications
  });
}
