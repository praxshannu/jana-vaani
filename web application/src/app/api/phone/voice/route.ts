import {
  buildLanguageMenuTwiml,
  buildRecordPromptTwiml,
  dtmfDigitToLanguage,
  PHONE_PROMPTS,
  resolvePublicBaseUrl,
} from "@/lib/phoneTwiml";
import { setCallLanguage, storePhoneAudio } from "@/lib/phoneSession";
import { hasSarvamApiKey, speakWithSarvam } from "@/lib/sarvam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function xmlResponse(xml: string): Response {
  return new Response(xml, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}

/**
 * Telephony entry webhook (Twilio / compatible PSTN) for basic keypad phones.
 * - First hit (no Digits): plays DTMF keypad menu (1=Telugu, 2=English, 3=Hindi).
 * - Second hit (with Digits): sets per-call language and prompts caller to speak.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const baseUrl = resolvePublicBaseUrl(request);
  const voiceUrl = `${baseUrl}/api/phone/voice`;
  const respondUrl = `${baseUrl}/api/phone/respond`;

  let callSid = url.searchParams.get("CallSid") || "anonymous-call";
  let digit = url.searchParams.get("Digits");

  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      callSid = String(form.get("CallSid") || callSid);
      if (form.has("Digits")) {
        digit = String(form.get("Digits") ?? "");
      }
    }
  } catch {
    // Keep query params if body is empty
  }

  const chosenLang = dtmfDigitToLanguage(digit);
  if (!chosenLang) {
    return xmlResponse(buildLanguageMenuTwiml(voiceUrl));
  }

  setCallLanguage(callSid, chosenLang);
  const promptText = PHONE_PROMPTS[chosenLang].speakPrompt;

  let audioUrl: string | null = null;
  if (hasSarvamApiKey()) {
    try {
      const tts = await speakWithSarvam({
        text: promptText,
        language: chosenLang,
      });
      const id = storePhoneAudio(tts.audioBase64, tts.mimeType);
      audioUrl = `${baseUrl}/api/phone/audio/${id}`;
    } catch (err) {
      console.warn("[jana-vaani] /api/phone/voice TTS fallback:", err);
    }
  }

  return xmlResponse(
    buildRecordPromptTwiml({
      audioUrl,
      fallbackText: promptText,
      language: chosenLang,
      respondUrl,
    }),
  );
}
