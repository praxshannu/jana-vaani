import {
  MAX_RECORD_IDS,
  SARVAM_LANGUAGE_CODE,
  SELECT_PROMPT,
  buildReplyPrompt,
} from "./constants.ts";
import type {
  HistoryMessage,
  IssueType,
  Language,
  RecordItem,
  SelectorOutput,
} from "./types.ts";

const VALID_ISSUE_TYPES = new Set<IssueType>([
  "workIncomplete",
  "workQuality",
  "moneyQuestion",
  "recordMissing",
  "other",
]);

function getSarvamBaseUrl(): string {
  return (process.env.SARVAM_BASE_URL || "https://api.sarvam.ai").replace(
    /\/+$/,
    "",
  );
}

export function hasSarvamApiKey(): boolean {
  return Boolean(process.env.SARVAM_API_KEY && process.env.SARVAM_API_KEY.trim());
}

function getSarvamApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new Error("SARVAM_API_KEY is not configured.");
  }
  return key;
}

const SELECTOR_JSON_SCHEMA = {
  type: "json_schema",
  json_schema: {
    name: "jana_vaani_selector",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: [
        "inScope",
        "isGreeting",
        "recordIds",
        "wantsContact",
        "issueType",
      ],
      properties: {
        inScope: { type: "boolean" },
        isGreeting: { type: "boolean" },
        recordIds: {
          type: "array",
          items: { type: "string" },
          maxItems: MAX_RECORD_IDS,
        },
        wantsContact: { type: "boolean" },
        issueType: {
          type: "string",
          enum: [
            "workIncomplete",
            "workQuality",
            "moneyQuestion",
            "recordMissing",
            "other",
          ],
        },
      },
    },
  },
};

function summarizeRecordsForSelector(records: RecordItem[]): string {
  const compact = records.map((rec) => {
    if (rec.kind === "work") {
      return {
        id: rec.id,
        kind: "work",
        titleEn: rec.titleEn,
        titleTe: rec.titleTe,
        place: rec.place,
        year: rec.year,
        status: rec.status,
        agency: rec.agency,
        updatedAt: rec.updatedAt,
        isDemo: rec.source.isDemo,
      };
    }
    return {
      id: rec.id,
      kind: rec.docType,
      titleEn: rec.titleEn,
      titleTe: rec.titleTe,
      snippet: rec.bodyText.slice(0, 350),
      publishedOn: rec.publishedOn,
      updatedAt: rec.updatedAt,
    };
  });
  return JSON.stringify(compact);
}

function parseJsonContent(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(unfenced) as Record<string, unknown>;
  } catch {
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1)) as Record<
        string,
        unknown
      >;
    }
    throw new SyntaxError("Could not extract valid JSON object from model output.");
  }
}

async function callSarvamChat(params: {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  responseFormat?: Record<string, unknown>;
}): Promise<string> {
  const res = await fetch(`${getSarvamBaseUrl()}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": getSarvamApiKey(),
    },
    body: JSON.stringify({
      model: "sarvam-105b",
      temperature: 0,
      reasoning_effort: null,
      messages: params.messages,
      ...(params.responseFormat
        ? { response_format: params.responseFormat }
        : {}),
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Sarvam chat failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new Error("Sarvam chat returned empty content.");
  }
  return content.trim();
}

export async function runSarvamSelector(params: {
  question: string;
  history: HistoryMessage[];
  records: RecordItem[];
}): Promise<SelectorOutput> {
  const validIds = new Set(params.records.map((r) => r.id));

  const userPayload = [
    `RECORDS (newest first): ${summarizeRecordsForSelector(params.records)}`,
    `HISTORY: ${JSON.stringify(params.history)}`,
    `MESSAGE: ${params.question}`,
  ].join("\n\n");

  let parsed: Record<string, unknown>;
  try {
    const raw = await callSarvamChat({
      messages: [
        { role: "system", content: SELECT_PROMPT },
        { role: "user", content: userPayload },
      ],
      responseFormat: SELECTOR_JSON_SCHEMA,
    });
    parsed = parseJsonContent(raw);
  } catch (err) {
    if (!(err instanceof SyntaxError)) throw err;
    const retryRaw = await callSarvamChat({
      messages: [
        { role: "system", content: SELECT_PROMPT },
        {
          role: "user",
          content: `${userPayload}\n\nIMPORTANT: Return ONLY one valid JSON object matching the schema.`,
        },
      ],
      responseFormat: SELECTOR_JSON_SCHEMA,
    });
    parsed = parseJsonContent(retryRaw);
  }
  const rawIds = Array.isArray(parsed.recordIds) ? parsed.recordIds : [];
  const filteredIds = [
    ...new Set(
      rawIds.filter(
        (id): id is string => typeof id === "string" && validIds.has(id),
      ),
    ),
  ].slice(0, MAX_RECORD_IDS);

  const issueType: IssueType = VALID_ISSUE_TYPES.has(
    parsed.issueType as IssueType,
  )
    ? (parsed.issueType as IssueType)
    : "other";

  return {
    inScope: Boolean(parsed.inScope),
    isGreeting: Boolean(parsed.isGreeting),
    recordIds: filteredIds,
    wantsContact: Boolean(parsed.wantsContact),
    issueType,
  };
}

export async function runSarvamReply(params: {
  language: Language;
  question: string;
  history?: HistoryMessage[];
  evidencePayload: Record<string, unknown>;
  retryNote?: string;
}): Promise<string> {
  const systemPrompt = buildReplyPrompt(params.language);
  const parts: string[] = [];

  if (params.history && params.history.length > 0) {
    parts.push(`CONVERSATION_HISTORY: ${JSON.stringify(params.history)}`);
  }

  parts.push(`EVIDENCE: ${JSON.stringify(params.evidencePayload)}`);
  parts.push(`QUESTION: ${params.question}`);

  if (params.retryNote) {
    parts.push(`IMPORTANT: ${params.retryNote}`);
  }

  return callSarvamChat({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: parts.join("\n\n") },
    ],
  });
}

export async function runSarvamIngestionSummary(params: {
  title: string;
  sourceText: string;
}): Promise<{ relevant: boolean; summary: string } | null> {
  const system =
    'Decide whether a government document or press release is relevant to ordinary citizens in Andhra Pradesh (works, budgets, rural development, welfare schemes, RTI, public services). Return strict JSON: {"relevant": boolean, "summary": string}. Keep the summary under 2 sentences using ONLY facts and exact digits from SOURCE_TEXT. Do not invent any number.';
  const raw = await callSarvamChat({
    messages: [
      { role: "system", content: system },
      {
        role: "user",
        content: `TITLE: ${params.title}\n\nSOURCE_TEXT: ${params.sourceText.slice(0, 6000)}`,
      },
    ],
    responseFormat: {
      type: "json_schema",
      json_schema: {
        name: "ingestion_relevance",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["relevant", "summary"],
          properties: {
            relevant: { type: "boolean" },
            summary: { type: "string" },
          },
        },
      },
    },
  });

  const parsed = parseJsonContent(raw);
  const relevant = Boolean(parsed.relevant);
  const summary = typeof parsed.summary === "string" ? parsed.summary.trim() : "";
  if (!relevant || !summary) return null;
  return { relevant, summary };
}

export async function transcribeWithSarvam(params: {
  audioBuffer: ArrayBuffer;
  filename: string;
  mimeType: string;
  language: Language;
}): Promise<string> {
  const form = new FormData();
  const blob = new Blob([params.audioBuffer], {
    type: params.mimeType || "audio/webm",
  });
  form.append("file", blob, params.filename || "audio.webm");
  form.append("model", "saaras:v4");
  form.append("mode", "codemix");
  form.append("language_code", SARVAM_LANGUAGE_CODE[params.language]);

  const res = await fetch(`${getSarvamBaseUrl()}/speech-to-text`, {
    method: "POST",
    headers: {
      "api-subscription-key": getSarvamApiKey(),
    },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Sarvam STT failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { transcript?: string; text?: string };
  const text = (data.transcript ?? data.text ?? "").trim();
  if (!text) {
    throw new Error("Sarvam STT returned empty transcript.");
  }
  return text;
}

export async function speakWithSarvam(params: {
  text: string;
  language: Language;
}): Promise<{ audioBase64: string; mimeType: "audio/mpeg" }> {
  const res = await fetch(`${getSarvamBaseUrl()}/text-to-speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": getSarvamApiKey(),
    },
    body: JSON.stringify({
      text: params.text,
      target_language_code: SARVAM_LANGUAGE_CODE[params.language],
      speaker: "priya",
      model: "bulbul:v3",
      output_audio_codec: "mp3",
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Sarvam TTS failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { audios?: string[] };
  const audioBase64 = data.audios?.[0];
  if (typeof audioBase64 !== "string" || audioBase64.length === 0) {
    throw new Error("Sarvam TTS returned no audio.");
  }
  return {
    audioBase64,
    mimeType: "audio/mpeg",
  };
}
