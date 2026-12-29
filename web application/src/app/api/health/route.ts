import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { getHealthSnapshot } from "@/lib/repository";
import type { HealthResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET() {
  try {
    const snap = await getHealthSnapshot();
    const body: HealthResponse = {
      ok: true,
      lastUpdated: snap.lastUpdated,
      records: snap.records,
    };
    return jsonWithCors(body, 200);
  } catch (err) {
    console.error("[jana-vaani] /api/health error:", err);
    return jsonWithCors({ ok: false, error: "healthCheckFailed" }, 500);
  }
}
