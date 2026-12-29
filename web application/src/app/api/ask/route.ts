import { z } from "zod";
import { runAskPipeline } from "@/lib/askPipeline";
import { jsonWithCors, optionsResponse } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AskRequestSchema = z.object({
  question: z.string().trim().min(1),
  language: z.enum(["te", "en", "hi", "tenglish"]),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string(),
      }),
    )
    .optional(),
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

  const parsed = AskRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonWithCors({ error: "badRequest" }, 400);
  }

  const response = await runAskPipeline(parsed.data);
  return jsonWithCors(response, 200);
}
