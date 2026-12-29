import { formatIndianNumber } from "./format.ts";
import type {
  HistoryMessage,
  IssueType,
  Language,
  RecordItem,
  SelectorOutput,
  WorkRecord,
} from "./types.ts";

export function isMockModeEnabled(): boolean {
  return process.env.ENABLE_MOCK_MODE?.trim().toLowerCase() === "true";
}

function includesAny(text: string, terms: string[]): boolean {
  const lower = text.toLowerCase();
  return terms.some((term) => lower.includes(term.toLowerCase()));
}

/**
 * Deterministic local selector used ONLY when ENABLE_MOCK_MODE=true and SARVAM_API_KEY is unset.
 * Never invents records or numbers; selects strictly from the provided repository records.
 */
export function runMockSelector(params: {
  question: string;
  history: HistoryMessage[];
  records: RecordItem[];
}): SelectorOutput {
  const q = params.question.trim();
  const qLower = q.toLowerCase();
  const validIds = new Set(params.records.map((r) => r.id));

  // Pure greeting check
  if (
    /^(hi|hello|hey|namaste|namaskaram|నమస్తే|నమస్కారం|नमस्ते)\s*[!?.]*$/iu.test(
      q,
    )
  ) {
    return {
      inScope: true,
      isGreeting: true,
      recordIds: [],
      wantsContact: false,
      issueType: "other",
    };
  }

  // Out-of-scope politics / voting advice
  if (
    includesAny(qLower, [
      "vote",
      "party",
      "election",
      "mla",
      "mp",
      "ఓటు",
      "वोट",
      "evariki vote",
    ])
  ) {
    return {
      inScope: false,
      isGreeting: false,
      recordIds: [],
      wantsContact: false,
      issueType: "other",
    };
  }

  const wantsContact = includesAny(qLower, [
    "em cheyali",
    "what should i do",
    "whom to contact",
    "who to contact",
    "contact",
    "complaint",
    "incomplete",
    "ayipoledu",
    "poor quality",
    "damaged",
    "not finished",
    "ఎవరిని సంప్రదించాలి",
    "ఏం చేయాలి",
    "किससे संपर्क",
  ]);

  let issueType: IssueType = "moneyQuestion";
  if (
    includesAny(qLower, [
      "ayipoledu",
      "incomplete",
      "not finished",
      "pending",
      "delayed",
    ])
  ) {
    issueType = "workIncomplete";
  } else if (includesAny(qLower, ["quality", "damaged", "broken"])) {
    issueType = "workQuality";
  }

  // Latest updates / releases
  if (
    includesAny(qLower, [
      "kotha updates",
      "latest updates",
      "latest news",
      "new updates",
      "updates",
      "కొత్త అప్డేట్",
      "ताज़ा अपडेट",
    ])
  ) {
    const releases = params.records
      .filter((r) => r.kind === "document" && r.docType === "release")
      .slice(0, 3)
      .map((r) => r.id);
    return {
      inScope: true,
      isGreeting: false,
      recordIds: releases,
      wantsContact: false,
      issueType: "recordMissing",
    };
  }

  // RTI questions
  if (
    includesAny(qLower, [
      "rti",
      "సమాచార హక్కు",
      "सूचना का अधिकार",
      "information act",
    ])
  ) {
    if (includesAny(qLower, ["fee", "cost", "రుసుము", "फीस", "fees"])) {
      return {
        inScope: true,
        isGreeting: false,
        recordIds: validIds.has("doc-rti-fee") ? ["doc-rti-fee"] : [],
        wantsContact: false,
        issueType: "moneyQuestion",
      };
    }
    if (
      includesAny(qLower, [
        "how long",
        "days",
        "time",
        "reply",
        "appeal",
        "గడువు",
        "दिन",
      ])
    ) {
      return {
        inScope: true,
        isGreeting: false,
        recordIds: validIds.has("doc-rti-time") ? ["doc-rti-time"] : [],
        wantsContact: false,
        issueType: "recordMissing",
      };
    }
    return {
      inScope: true,
      isGreeting: false,
      recordIds: validIds.has("doc-rti-request") ? ["doc-rti-request"] : [],
      wantsContact: false,
      issueType: "recordMissing",
    };
  }

  // Bridge or unsupported infrastructure
  if (includesAny(qLower, ["bridge", "వంతెన", "पुल"])) {
    return {
      inScope: true,
      isGreeting: false,
      recordIds: [],
      wantsContact: true,
      issueType: "moneyQuestion",
    };
  }

  // Village road (directly or via recent history follow-up)
  const historyMentionsRoad = params.history.some((h) =>
    includesAny(h.text, ["road", "రోడ్", "సड़क", "5,00,000", "3,20,000"]),
  );
  if (
    includesAny(qLower, ["road", "రోడ్", "सड़क", "rodd"]) ||
    (wantsContact && historyMentionsRoad)
  ) {
    return {
      inScope: true,
      isGreeting: false,
      recordIds: validIds.has("work-road-1") ? ["work-road-1"] : [],
      wantsContact,
      issueType,
    };
  }

  // Unrecognized civic topic -> no_evidence (never hallucinate)
  return {
    inScope: true,
    isGreeting: false,
    recordIds: [],
    wantsContact: true,
    issueType: "recordMissing",
  };
}

/**
 * Deterministic reply formatter used ONLY when ENABLE_MOCK_MODE=true.
 * Uses strictly values present in the selected records.
 */
export function runMockReply(params: {
  language: Language;
  selectedRecords: RecordItem[];
  officeName: string | null;
}): string {
  const work = params.selectedRecords.find(
    (r): r is WorkRecord => r.kind === "work",
  );
  if (work && work.plannedInr !== null && work.spentInr !== null) {
    const balance = work.plannedInr - work.spentInr;
    const p = formatIndianNumber(work.plannedInr);
    const s = formatIndianNumber(work.spentInr);
    const b = formatIndianNumber(balance);
    const demoNote = work.source.isDemo;

    if (params.language === "te") {
      const base = demoNote
        ? `ఇది నమూనా డేటా. ${p} రూపాయలు మంజూరు చేశారు, ${s} రూపాయలు ఖర్చు చేశారు, కాబట్టి ${b} రూపాయలు మిగిలాయి.`
        : `${p} రూపాయలు మంజూరు చేశారు, ${s} రూపాయలు ఖర్చు చేశారు, కాబట్టి ${b} రూపాయలు మిగిలాయి.`;
      return params.officeName
        ? `${base} దయచేసి ${params.officeName} ను సంప్రదించండి.`
        : `${base} పని ఇంకా కొనసాగుతోంది. ఎవరిని సంప్రదించాలో తెలుసుకోవాలా?`;
    }
    if (params.language === "hi") {
      const base = demoNote
        ? `यह नमूना डेटा है। ${p} रुपये स्वीकृत हैं और ${s} रुपये खर्च हुए हैं, इसलिए ${b} रुपये शेष हैं।`
        : `${p} रुपये स्वीकृत हैं और ${s} रुपये खर्च हुए हैं, इसलिए ${b} रुपये शेष हैं।`;
      return params.officeName
        ? `${base} कृपया ${params.officeName} से संपर्क करें।`
        : `${base} काम अभी चल रहा है। क्या आप जानना चाहते हैं कि किससे संपर्क करें?`;
    }
    if (params.language === "tenglish") {
      const base = demoNote
        ? `Idi sample data. ${p} rupees planned, ${s} rupees spent, so ${b} rupees remaining.`
        : `${p} rupees planned, ${s} rupees spent, so ${b} rupees remaining.`;
      return params.officeName
        ? `${base} Please ${params.officeName} ni contact cheyandi.`
        : `${base} Work inka progress lo undi. Evarini contact cheyalo telusukovala?`;
    }
    const base = demoNote
      ? `This is sample data. ${p} rupees were planned and ${s} spent, so ${b} remains.`
      : `${p} rupees were planned and ${s} spent, so ${b} remains.`;
    return params.officeName
      ? `${base} Please contact ${params.officeName}.`
      : `${base} The work is still in progress. Do you want to know whom to contact?`;
  }

  // Non-work document(s) / releases: return concise body text directly from records
  const summaries = params.selectedRecords
    .map((r) => r.bodyText)
    .join(" ")
    .trim();
  return summaries;
}
