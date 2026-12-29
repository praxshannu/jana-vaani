import { runAskPipeline } from "@/lib/askPipeline";
import { FIXED_SENTENCES, MAX_AUDIO_BYTES } from "@/lib/constants";
import {
  appendCallTurn,
  getOrCreateCallSession,
  storePhoneAudio,
} from "@/lib/phoneSession";
import {
  buildAnswerAndLoopTwiml,
  buildRecordPromptTwiml,
  buildSpokenPhoneText,
  PHONE_PROMPTS,
  resolvePublicBaseUrl,
} from "@/lib/phoneTwiml";
import {
  hasSarvamApiKey,
  speakWithSarvam,
  transcribeWithSarvam,
} from "@/lib/sarvam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function xmlResponse(xml: string): Response {
  return new Response(xml, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}

function getTwilioAuthHeader(recordingUrl: string): Record<string, string> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!sid || !token) return {};
  try {
    const parsed = new URL(recordingUrl);
    if (parsed.hostname.endsWith("twilio.com")) {
      return {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
      };
    }
  } catch {
    // Ignore malformed URL
  }
  return {};
}

async function synthesizeToUrl(
  baseUrl: string,
  text: string,
  language: "te" | "en" | "hi" | "tenglish",
): Promise<string | null> {
  if (!hasSarvamApiKey()) return null;
  try {
    const tts = await speakWithSarvam({ text, language });
    const id = storePhoneAudio(tts.audioBase64, tts.mimeType);
    return `${baseUrl}/api/phone/audio/${id}`;
  } catch (err) {
    console.warn("[jana-vaani] /api/phone/respond TTS fallback:", err);
    return null;
  }
}

/**
 * Handles the recorded voice question from a keypad phone call:
 * 1. Downloads audio from carrier RecordingUrl
 * 2. Transcribes via Sarvam saaras:v4
 * 3. Runs runAskPipeline() with per-call conversational memory (CallSid)
 * 4. Synthesizes reply via Sarvam bulbul:v3 MP3
 * 5. Returns TwiML <Play> + <Record> loop for multi-turn follow-ups
 */
export async function POST(request: Request) {
  const baseUrl = resolvePublicBaseUrl(request);
  const respondUrl = `${baseUrl}/api/phone/respond`;

  let callSid = "anonymous-call";
  let recordingUrl = "";

  try {
    const form = await request.formData();
    callSid = String(form.get("CallSid") || callSid);
    recordingUrl = String(form.get("RecordingUrl") || "").trim();
  } catch {
    return xmlResponse(
      buildRecordPromptTwiml({
        fallbackText: PHONE_PROMPTS.te.retryPrompt,
        language: "te",
        respondUrl,
      }),
    );
  }

  const session = getOrCreateCallSession(callSid, "te");
  const lang = session.language;
  const prompts = PHONE_PROMPTS[lang];

  if (!recordingUrl) {
    return xmlResponse(
      buildRecordPromptTwiml({
        fallbackText: prompts.retryPrompt,
        language: lang,
        respondUrl,
      }),
    );
  }

  // Request WAV format if carrier is Twilio and no extension is attached
  const downloadUrl =
    recordingUrl.includes("twilio.com") && !/\.(wav|mp3|ogg)$/i.test(recordingUrl)
      ? `${recordingUrl}.wav`
      : recordingUrl;

  let transcript = "";
  try {
    const audioRes = await fetch(downloadUrl, {
      headers: getTwilioAuthHeader(downloadUrl),
      signal: AbortSignal.timeout(15_000),
    });
    if (!audioRes.ok) {
      throw new Error(`Recording fetch failed (${audioRes.status})`);
    }
    const buf = await audioRes.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_AUDIO_BYTES) {
      throw new Error("Invalid recording size");
    }
    const mimeType =
      audioRes.headers.get("content-type")?.split(";")[0].trim() || "audio/wav";
    const ext = mimeType.includes("mpeg")
      ? "mp3"
      : mimeType.includes("webm")
        ? "webm"
        : "wav";

    transcript = await transcribeWithSarvam({
      audioBuffer: buf,
      filename: `call.${ext}`,
      mimeType,
      language: lang,
    });
  } catch (err) {
    console.error("[jana-vaani] /api/phone/respond STT error:", err);
    const retryAudio = await synthesizeToUrl(baseUrl, prompts.retryPrompt, lang);
    return xmlResponse(
      buildRecordPromptTwiml({
        audioUrl: retryAudio,
        fallbackText: prompts.retryPrompt,
        language: lang,
        respondUrl,
      }),
    );
  }

  const result = await runAskPipeline({
    question: transcript,
    language: lang,
    history: session.history,
  });

  const spokenText =
    result.status === "error"
      ? FIXED_SENTENCES.error[lang]
      : buildSpokenPhoneText(result, lang);

  // Store turn in per-call conversational memory for follow-ups
  if (result.status !== "error") {
    appendCallTurn(callSid, transcript, result.reply);
  }

  const [answerAudioUrl, followUpAudioUrl] = await Promise.all([
    synthesizeToUrl(baseUrl, spokenText, lang),
    synthesizeToUrl(baseUrl, prompts.followUpPrompt, lang),
  ]);

  return xmlResponse(
    buildAnswerAndLoopTwiml({
      answerAudioUrl,
      answerFallbackText: spokenText,
      followUpAudioUrl,
      language: lang,
      respondUrl,
    }),
  );
}
