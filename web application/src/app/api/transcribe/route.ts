import { MAX_AUDIO_BYTES, SUPPORTED_LANGUAGES } from "@/lib/constants";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { hasSarvamApiKey, transcribeWithSarvam } from "@/lib/sarvam";
import type { Language } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "video/webm",
  "video/mp4",
]);

function isValidAudioFile(file: File): boolean {
  const mime = (file.type || "").split(";")[0].trim().toLowerCase();
  if (ALLOWED_MIME_TYPES.has(mime)) return true;
  const lowerName = (file.name || "").toLowerCase();
  return (
    (mime === "" || mime === "application/octet-stream") &&
    (lowerName.endsWith(".webm") ||
      lowerName.endsWith(".mp4") ||
      lowerName.endsWith(".m4a"))
  );
}

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonWithCors({ error: "badRequest" }, 400);
  }

  const audio = formData.get("audio");
  const rawLanguage = formData.get("language");

  if (
    !(audio instanceof File) ||
    audio.size === 0 ||
    audio.size > MAX_AUDIO_BYTES ||
    !isValidAudioFile(audio) ||
    typeof rawLanguage !== "string" ||
    !SUPPORTED_LANGUAGES.includes(rawLanguage as Language)
  ) {
    return jsonWithCors({ error: "badRequest" }, 400);
  }

  if (!hasSarvamApiKey()) {
    return jsonWithCors({ error: "transcribeUnavailable" }, 502);
  }

  try {
    const audioBuffer = await audio.arrayBuffer();
    const mimeType =
      (audio.type || "").split(";")[0].trim().toLowerCase() ||
      (audio.name.toLowerCase().endsWith(".mp4") ? "audio/mp4" : "audio/webm");
    const text = await transcribeWithSarvam({
      audioBuffer,
      filename: audio.name || "audio.webm",
      mimeType,
      language: rawLanguage as Language,
    });
    return jsonWithCors({ text }, 200);
  } catch (err) {
    console.error("[jana-vaani] /api/transcribe error:", err);
    return jsonWithCors(
      { error: "transcribeFailed" },
      502,
    );
  }
}
