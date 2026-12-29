import {
  FIXED_SENTENCES,
  MAX_HISTORY_MESSAGES,
  MAX_RECORD_IDS,
  WORK_FALLBACK_TEMPLATES,
} from "./constants.ts";
import { formatIndianNumber } from "./format.ts";
import {
  isMockModeEnabled,
  runMockReply,
  runMockSelector,
} from "./mockPipeline.ts";
import { verifyNumbersAgainstEvidence } from "./numericGate.ts";
import {
  buildNoEvidenceReply,
  buildShareText,
  getOfficeInfo,
  resolveOfficeId,
} from "./office.ts";
import { loadRepositorySnapshot } from "./repository.ts";
import { sanitizeQuestion } from "./sanitize.ts";
import {
  hasSarvamApiKey,
  runSarvamReply,
  runSarvamSelector,
} from "./sarvam.ts";
import type {
  Amounts,
  AskRequest,
  AskResponse,
  HistoryMessage,
  Language,
  OfficeInfo,
  RecordItem,
  SelectorOutput,
  SourceItem,
  WorkRecord,
} from "./types.ts";

export interface AskPipelineDependencies {
  loadSnapshot: typeof loadRepositorySnapshot;
  select: (params: {
    question: string;
    history: HistoryMessage[];
    records: RecordItem[];
  }) => Promise<SelectorOutput>;
  generateReply: (params: {
    language: Language;
    question: string;
    history: HistoryMessage[];
    evidencePayload: Record<string, unknown>;
    retryNote?: string;
  }) => Promise<string>;
}

/**
 * Extracts concise prior-turn context so follow-up questions (e.g.
 * "What about women?", "Give me quarterly numbers", "Explain that")
 * retrieve the same relevant report chunks from PostgreSQL FTS.
 */
export function buildRetrievalContextText(history: HistoryMessage[]): string {
  if (history.length === 0) return "";
  return history
    .slice(-4)
    .map((m) => m.text)
    .join(" ")
    .slice(0, 800);
}

function deduplicateSources(records: RecordItem[]): SourceItem[] {
  const seen = new Set<string>();
  const out: SourceItem[] = [];
  for (const rec of records) {
    const key = `${rec.source.url}::${rec.source.title}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({
        title: rec.source.title,
        issuer: rec.source.issuer,
        url: rec.source.url,
        checkedOn: rec.source.checkedOn,
        isDemo: rec.source.isDemo,
      });
    }
  }
  return out;
}

function buildAmounts(work: WorkRecord | undefined): Amounts | null {
  if (!work || work.plannedInr === null || work.spentInr === null) {
    return null;
  }
  return {
    planned: work.plannedInr,
    spent: work.spentInr,
    balance: work.plannedInr - work.spentInr,
  };
}

function buildEvidencePayload(
  selectedRecords: RecordItem[],
  amounts: Amounts | null,
  office: OfficeInfo | null,
): Record<string, unknown> {
  return {
    records: selectedRecords.map((rec) => {
      if (rec.kind === "work") {
        const balance =
          rec.plannedInr !== null && rec.spentInr !== null
            ? rec.plannedInr - rec.spentInr
            : null;
        return {
          id: rec.id,
          kind: "work",
          titleTe: rec.titleTe,
          titleEn: rec.titleEn,
          place: rec.place,
          year: rec.year,
          agency: rec.agency,
          status: rec.status,
          planned: rec.plannedInr,
          spent: rec.spentInr,
          balance,
          plannedFormatted:
            rec.plannedInr !== null ? formatIndianNumber(rec.plannedInr) : null,
          spentFormatted:
            rec.spentInr !== null ? formatIndianNumber(rec.spentInr) : null,
          balanceFormatted:
            balance !== null ? formatIndianNumber(balance) : null,
          isDemo: rec.source.isDemo,
          sourceTitle: rec.source.title,
          sourceUrl: rec.source.url,
          checkedOn: rec.source.checkedOn,
        };
      }
      return {
        id: rec.id,
        kind: rec.docType,
        titleTe: rec.titleTe,
        titleEn: rec.titleEn,
        bodyText: rec.bodyText,
        publishedOn: rec.publishedOn,
        isDemo: rec.source.isDemo,
        sourceTitle: rec.source.title,
        sourceUrl: rec.source.url,
        checkedOn: rec.source.checkedOn,
      };
    }),
    ...(amounts
      ? {
          computedAmounts: {
            planned: amounts.planned,
            spent: amounts.spent,
            balance: amounts.balance,
            plannedFormatted: formatIndianNumber(amounts.planned),
            spentFormatted: formatIndianNumber(amounts.spent),
            balanceFormatted: formatIndianNumber(amounts.balance),
          },
        }
      : {}),
    ...(office ? { office } : {}),
  };
}

function buildWorkFallbackSentence(
  language: Language,
  work: WorkRecord,
  amounts: Amounts,
): string {
  const title =
    language === "te" || language === "tenglish" ? work.titleTe : work.titleEn;
  return WORK_FALLBACK_TEMPLATES[language]
    .replace("{title}", title)
    .replace("{planned}", formatIndianNumber(amounts.planned))
    .replace("{spent}", formatIndianNumber(amounts.spent))
    .replace("{balance}", formatIndianNumber(amounts.balance));
}

function createDefaultDependencies(): AskPipelineDependencies {
  const useSarvam = hasSarvamApiKey();
  const useMock = !useSarvam && isMockModeEnabled();

  if (!useSarvam && !useMock) {
    throw new Error("SARVAM_API_KEY is not configured.");
  }

  return {
    loadSnapshot: loadRepositorySnapshot,
    select: async (params) => {
      if (useSarvam) return runSarvamSelector(params);
      return runMockSelector(params);
    },
    generateReply: async (params) => {
      if (useSarvam) return runSarvamReply(params);
      const selected = (
        params.evidencePayload.records as Array<{ id: string }>
      ).map((r) => r.id);
      const snap = await loadRepositorySnapshot();
      const byId = new Map(snap.records.map((r) => [r.id, r]));
      const chosen = selected
        .map((id) => byId.get(id))
        .filter((r): r is RecordItem => Boolean(r));
      const office = params.evidencePayload.office as OfficeInfo | undefined;
      return runMockReply({
        language: params.language,
        selectedRecords: chosen,
        officeName: office?.name ?? null,
      });
    },
  };
}

/**
 * Executes the exact 7-step pipeline from Spec Section 4.
 */
export async function runAskPipeline(
  input: AskRequest,
  injectedDeps?: AskPipelineDependencies,
): Promise<AskResponse> {
  const language = input.language;

  // Step 1: Sanitize input (trim to 500 chars, redact Aadhaar & OTP)
  const sanitizedQuestion = sanitizeQuestion(input.question);
  const sanitizedHistory: HistoryMessage[] = (input.history ?? [])
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({
      role: m.role,
      text: sanitizeQuestion(m.text),
    }));

  let lastUpdated: string | null = null;

  try {
    const deps = injectedDeps ?? createDefaultDependencies();
    const retrievalContext = buildRetrievalContextText(sanitizedHistory);
    const snapshot = await deps.loadSnapshot(
      sanitizedQuestion,
      retrievalContext || undefined,
    );
    lastUpdated = snapshot.lastUpdated;

    // Step 2: LLM Call 1 — Select (strict JSON output)
    const selection = await deps.select({
      question: sanitizedQuestion,
      history: sanitizedHistory,
      records: snapshot.records,
    });

    const recordMap = new Map(snapshot.records.map((r) => [r.id, r]));
    const selectedIds = [...new Set(selection.recordIds)]
      .filter((id) => recordMap.has(id))
      .slice(0, MAX_RECORD_IDS);

    // Step 3: Short-circuit rules
    if (selection.isGreeting) {
      return {
        status: "answered",
        reply: FIXED_SENTENCES.greeting[language],
        amounts: null,
        sources: [],
        office: null,
        shareText: null,
        lastUpdated,
      };
    }

    if (!selection.inScope) {
      return {
        status: "out_of_scope",
        reply: FIXED_SENTENCES.out_of_scope[language],
        amounts: null,
        sources: [],
        office: null,
        shareText: null,
        lastUpdated,
      };
    }

    if (selectedIds.length === 0) {
      const officeId = resolveOfficeId(selection.issueType, null);
      const office = getOfficeInfo(officeId, language);
      return {
        status: "no_evidence",
        reply: buildNoEvidenceReply(language, office.name),
        amounts: null,
        sources: [],
        office,
        shareText: buildShareText({
          language,
          question: sanitizedQuestion,
          office,
          sources: [],
        }),
        lastUpdated,
      };
    }

    // Step 4: Load evidence & compute deterministically
    const selectedRecords = selectedIds
      .map((id) => recordMap.get(id))
      .filter((r): r is RecordItem => Boolean(r));

    const primaryWork = selectedRecords.find(
      (r): r is WorkRecord => r.kind === "work",
    );
    const amounts = buildAmounts(primaryWork);
    const sources = deduplicateSources(selectedRecords);

    const officeId = resolveOfficeId(
      selection.issueType,
      primaryWork?.agency ?? null,
    );
    const resolvedOffice = getOfficeInfo(officeId, language);
    const office: OfficeInfo | null = selection.wantsContact
      ? resolvedOffice
      : null;
    const shareText = office
      ? buildShareText({
          language,
          question: sanitizedQuestion,
          office,
          sources,
        })
      : null;

    const evidencePayload = buildEvidencePayload(
      selectedRecords,
      amounts,
      office,
    );
    const evidenceString = JSON.stringify(evidencePayload);

    // Step 5: LLM Call 2 — Reply (with conversational history + grounded evidence)
    let replyText = await deps.generateReply({
      language,
      question: sanitizedQuestion,
      history: sanitizedHistory,
      evidencePayload,
    });

    // Step 6: Numeric verification gate (retry once -> fallback)
    let verification = verifyNumbersAgainstEvidence(replyText, evidenceString);
    if (!verification.valid) {
      replyText = await deps.generateReply({
        language,
        question: sanitizedQuestion,
        history: sanitizedHistory,
        evidencePayload,
        retryNote: `Remove unsupported numbers (${verification.unsupported.join(", ")}). Use ONLY numbers present in EVIDENCE.`,
      });
      verification = verifyNumbersAgainstEvidence(replyText, evidenceString);
    }

    if (!verification.valid) {
      // Fallback Sentence (work records with amounts) or no_evidence (missing amounts / non-work records)
      if (primaryWork && amounts) {
        return {
          status: "answered",
          reply: buildWorkFallbackSentence(language, primaryWork, amounts),
          amounts,
          sources,
          office,
          shareText,
          lastUpdated,
        };
      }
      const fallbackOffice = resolvedOffice;
      return {
        status: "no_evidence",
        reply: buildNoEvidenceReply(language, fallbackOffice.name),
        amounts: null,
        sources: [],
        office: fallbackOffice,
        shareText: buildShareText({
          language,
          question: sanitizedQuestion,
          office: fallbackOffice,
          sources: [],
        }),
        lastUpdated,
      };
    }

    // Step 7: Return JSON response matching Section 6
    return {
      status: "answered",
      reply: replyText,
      amounts,
      sources,
      office,
      shareText,
      lastUpdated,
    };
  } catch (err) {
    console.error("[jana-vaani] /api/ask pipeline error:", err);
    return {
      status: "error",
      reply: FIXED_SENTENCES.error[language],
      amounts: null,
      sources: [],
      office: null,
      shareText: null,
      lastUpdated,
    };
  }
}
