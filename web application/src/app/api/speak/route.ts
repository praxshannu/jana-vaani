import { z } from "zod";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { hasSarvamApiKey, speakWithSarvam } from "@/lib/sarvam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SpeakRequestSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  language: z.enum(["te", "en", "hi", "tenglish"]),
});

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonWithCors({ error: "badRequest" }, 400);
  }

  const parsed = SpeakRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonWithCors({ error: "badRequest" }, 400);
  }

  if (!hasSarvamApiKey()) {
    return jsonWithCors({ error: "speakUnavailable" }, 502);
  }

  try {
    const result = await speakWithSarvam(parsed.data);
    return jsonWithCors(result, 200);
  } catch (err) {
    console.error("[jana-vaani] /api/speak error:", err);
    return jsonWithCors({ error: "speakFailed" }, 502);
  }
}
