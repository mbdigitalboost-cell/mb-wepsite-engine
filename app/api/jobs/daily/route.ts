import { NextResponse } from "next/server";
import { getCurrentSite } from "@/lib/sites/current";

/**
 * [karpanel] Günlük iş (Vercel cron, vercel.json). vercel.json repo kökünde
 * olduğundan cron HER projede kurulur; bu yüzden route her sitede açıktır
 * (route-policy) ama saas dışındaki sitelerde hiçbir şey yapmadan 200 döner
 * (cron panoları kırmızı olmasın). saas'ta CRON_SECRET doğrulanır ve
 * Kârdayım'ın günlük uyarı e-postaları çalışır.
 */

export async function GET(request: Request) {
  if (getCurrentSite().kind !== "saas") {
    return NextResponse.json({ skipped: true });
  }
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const [{ runKardayimDailyNotices }, { runMetaDailyPull }] = await Promise.all([
    import("@/lib/sites/karpanel/notices"),
    import("@/lib/sites/karpanel/meta-ads"),
  ]);
  const notices = await runKardayimDailyNotices();
  const meta = await runMetaDailyPull();
  return NextResponse.json({ notices, meta });
}
