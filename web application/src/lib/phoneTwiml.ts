import type { AskResponse, Language } from "./types.ts";

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Maps keypad DTMF digits to Jana Vaani languages:
 * 1 -> Telugu (te), 2 -> English (en), 3 -> Hindi (hi)
 */
export function dtmfDigitToLanguage(digit: string | null | undefined): Language | null {
  const clean = (digit || "").trim();
  if (clean === "1") return "te";
  if (clean === "2") return "en";
  if (clean === "3") return "hi";
  return null;
}

export const PHONE_PROMPTS: Record<
  Language,
  {
    speakPrompt: string;
    followUpPrompt: string;
    retryPrompt: string;
    sayVoice: string;
    sayLang: string;
    carryPrefix: string;
  }
> = {
  te: {
    speakPrompt:
      "నమస్తే! నేను జనవాణి. బీప్ తర్వాత మీ ప్రశ్నను అడగండి.",
    followUpPrompt:
      "మరో ప్రశ్న ఉంటే బీప్ తర్వాత అడగండి. లేకపోతే కాల్ ఆపవచ్చు.",
    retryPrompt:
      "మీ మాట సరిగా వినిపించలేదు. దయచేసి బీప్ తర్వాత మళ్ళీ అడగండి.",
    sayVoice: "alice",
    sayLang: "te-IN",
    carryPrefix: "దయచేసి వీటిని తీసుకెళ్ళండి:",
  },
  en: {
    speakPrompt:
      "Namaste! I am Jana Vaani. Please ask your question after the beep.",
    followUpPrompt:
      "If you have another question, please ask after the beep. Otherwise, you may hang up.",
    retryPrompt:
      "I could not hear your question clearly. Please speak again after the beep.",
    sayVoice: "alice",
    sayLang: "en-IN",
    carryPrefix: "Please carry:",
  },
  hi: {
    speakPrompt:
      "नमस्ते! मैं जन वाणी हूँ। बीप के बाद अपना सवाल पूछिए।",
    followUpPrompt:
      "अगर कोई और सवाल हो, तो बीप के बाद पूछिए। वरना आप कॉल काट सकते हैं।",
    retryPrompt:
      "आपकी आवाज़ साफ नहीं सुनाई दी। कृपया बीप के बाद फिर बोलिए।",
    sayVoice: "alice",
    sayLang: "hi-IN",
    carryPrefix: "कृपया साथ ले जाएँ:",
  },
  tenglish: {
    speakPrompt:
      "నమస్తే! నేను Jana Vaani. Beep తర్వాత మీ question అడగండి.",
    followUpPrompt:
      "ఇంకో question ఉంటే beep తర్వాత అడగండి. లేకపోతే call cut చేయవచ్చు.",
    retryPrompt:
      "Voice clear గా వినబడలేదు. Please beep తర్వాత మళ్ళీ అడగండి.",
    sayVoice: "alice",
    sayLang: "te-IN",
    carryPrefix: "Carry చేయండి:",
  },
};

/**
 * Formats the exact spoken reply for a keypad phone caller (Spec Section 10):
 * speaks returned reply verbatim, plus office name & carry list if office !== null.
 */
export function buildSpokenPhoneText(
  response: AskResponse,
  language: Language,
): string {
  const parts = [response.reply.trim()];
  if (response.office) {
    const officeName = response.office.name.trim();
    if (!response.reply.includes(officeName)) {
      parts.push(officeName);
    }
    if (response.office.carry.length > 0) {
      parts.push(
        `${PHONE_PROMPTS[language].carryPrefix} ${response.office.carry.join(", ")}.`,
      );
    }
  }
  return parts.filter(Boolean).join(" ");
}

export function resolvePublicBaseUrl(request: Request): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "localhost:3000";
  return `${proto}://${host}`;
}

export function buildLanguageMenuTwiml(actionUrl: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `  <Gather numDigits="1" timeout="8" action="${escapeXml(actionUrl)}" method="POST">`,
    '    <Say language="te-IN">నమస్తే! జనవాణికి స్వాగతం. తెలుగు కోసం 1 నొక్కండి.</Say>',
    '    <Say language="en-IN">For English, press 2.</Say>',
    '    <Say language="hi-IN">हिंदी के लिए 3 दबाएँ।</Say>',
    "  </Gather>",
    `  <Redirect method="POST">${escapeXml(actionUrl)}?Digits=1</Redirect>`,
    "</Response>",
  ].join("\n");
}

export function buildRecordPromptTwiml(params: {
  audioUrl?: string | null;
  fallbackText: string;
  language: Language;
  respondUrl: string;
}): string {
  const p = PHONE_PROMPTS[params.language];
  const promptNode = params.audioUrl
    ? `  <Play>${escapeXml(params.audioUrl)}</Play>`
    : `  <Say voice="${p.sayVoice}" language="${p.sayLang}">${escapeXml(params.fallbackText)}</Say>`;

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    promptNode,
    `  <Record maxLength="20" playBeep="true" timeout="4" trim="trim-silence" action="${escapeXml(params.respondUrl)}" method="POST" />`,
    `  <Say voice="${p.sayVoice}" language="${p.sayLang}">${escapeXml(p.retryPrompt)}</Say>`,
    `  <Record maxLength="20" playBeep="true" timeout="4" trim="trim-silence" action="${escapeXml(params.respondUrl)}" method="POST" />`,
    "</Response>",
  ].join("\n");
}

export function buildAnswerAndLoopTwiml(params: {
  answerAudioUrl?: string | null;
  answerFallbackText: string;
  followUpAudioUrl?: string | null;
  language: Language;
  respondUrl: string;
}): string {
  const p = PHONE_PROMPTS[params.language];
  const answerNode = params.answerAudioUrl
    ? `  <Play>${escapeXml(params.answerAudioUrl)}</Play>`
    : `  <Say voice="${p.sayVoice}" language="${p.sayLang}">${escapeXml(params.answerFallbackText)}</Say>`;
  const followUpNode = params.followUpAudioUrl
    ? `  <Play>${escapeXml(params.followUpAudioUrl)}</Play>`
    : `  <Say voice="${p.sayVoice}" language="${p.sayLang}">${escapeXml(p.followUpPrompt)}</Say>`;

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    answerNode,
    followUpNode,
    `  <Record maxLength="20" playBeep="true" timeout="5" trim="trim-silence" action="${escapeXml(params.respondUrl)}" method="POST" />`,
    "</Response>",
  ].join("\n");
}
