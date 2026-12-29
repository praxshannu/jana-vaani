import { API_BASE_URL } from "./config";
import { ERROR_BY_LANG, OUT_OF_SCOPE_BY_LANG } from "./copy";
import type {
  AskResponse,
  HealthResponse,
  HistoryMessage,
  Language,
} from "./types";

/**
 * Spec Section 6 Mock Mode (active when API_BASE_URL === ""):
 * - Example A ("road" or "రోడ్")
 * - Example B ("bridge" or "వంతెన")
 * - Example C (default out_of_scope)
 */
function buildMockAskResponse(
  question: string,
  language: Language,
): AskResponse {
  const lower = question.toLowerCase();
  const now = "2026-12-29T12:00:00Z";

  if (lower.includes("road") || question.includes("రోడ్") || question.includes("सड़क")) {
    return {
      status: "answered",
      reply:
        "This is sample data. 5,00,000 rupees were planned and 3,20,000 spent, so 1,80,000 remains. The work is still in progress. Do you want to know whom to contact?",
      amounts: { planned: 500000, spent: 320000, balance: 180000 },
      sources: [
        {
          title: "DEMO RECORD, replace with the e-GramSwaraj report",
          issuer: "Team NDG (sample)",
          url: "https://egramswaraj.gov.in/",
          checkedOn: "2026-12-29",
          isDemo: true,
        },
      ],
      office: null,
      shareText: null,
      lastUpdated: now,
    };
  }

  if (
    lower.includes("bridge") ||
    question.includes("వంతెన") ||
    question.includes("पुल")
  ) {
    return {
      status: "no_evidence",
      reply:
        "I cannot find evidence for that in the government records I have. Please contact the Panchayat Secretary at your village secretariat.",
      amounts: null,
      sources: [],
      office: {
        name: "the Panchayat Secretary at your village secretariat",
        phone: null,
        carry: ["work name and year", "a photo of the road"],
      },
      shareText: `JANA VAANI\nQuestion: ${question}\nContact: the Panchayat Secretary at your village secretariat\nCarry: work name and year, a photo of the road\nThis is not a government service.`,
      lastUpdated: now,
    };
  }

  return {
    status: "out_of_scope",
    reply: OUT_OF_SCOPE_BY_LANG[language],
    amounts: null,
    sources: [],
    office: null,
    shareText: null,
    lastUpdated: now,
  };
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  if (!API_BASE_URL) {
    return {
      ok: true,
      lastUpdated: "2026-12-29T12:00:00Z",
      records: 4,
    };
  }
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`);
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function askQuestion(params: {
  question: string;
  language: Language;
  history: HistoryMessage[];
}): Promise<AskResponse> {
  if (!API_BASE_URL) {
    return buildMockAskResponse(params.question, params.language);
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: params.question,
        language: params.language,
        history: params.history.slice(-6),
      }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as AskResponse;
  } catch {
    return {
      status: "error",
      reply: ERROR_BY_LANG[params.language],
      amounts: null,
      sources: [],
      office: null,
      shareText: null,
      lastUpdated: null,
    };
  }
}

export async function transcribeAudio(params: {
  audioBlob: Blob;
  language: Language;
}): Promise<string> {
  if (!API_BASE_URL) {
    throw new Error("Voice transcription requires a connected backend API.");
  }

  const ext = params.audioBlob.type.includes("mp4") ? "mp4" : "webm";
  const form = new FormData();
  form.append("audio", params.audioBlob, `recording.${ext}`);
  form.append("language", params.language);

  const res = await fetch(`${API_BASE_URL}/api/transcribe`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    throw new Error(`Transcribe failed (${res.status})`);
  }

  const data = (await res.json()) as { text?: string };
  if (!data.text || !data.text.trim()) {
    throw new Error("Empty transcript");
  }
  return data.text.trim();
}

export async function speakText(params: {
  text: string;
  language: Language;
}): Promise<{ audioBase64: string; mimeType: string }> {
  if (!API_BASE_URL) {
    throw new Error("Voice playback requires a connected backend API.");
  }

  const res = await fetch(`${API_BASE_URL}/api/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(`Speak failed (${res.status})`);
  }

  const data = (await res.json()) as {
    audioBase64?: string;
    mimeType?: string;
  };
  if (!data.audioBase64) {
    throw new Error("Missing audio payload");
  }
  return {
    audioBase64: data.audioBase64,
    mimeType: data.mimeType || "audio/mpeg",
  };
}
