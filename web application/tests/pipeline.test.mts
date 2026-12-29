import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildRetrievalContextText,
  runAskPipeline,
} from "../src/lib/askPipeline.ts";
import { FIXED_SENTENCES, MAX_QUESTION_CHARS } from "../src/lib/constants.ts";
import { formatIndianNumber } from "../src/lib/format.ts";
import {
  isAllowlistedGovUrl,
  isSummaryNumericallyGrounded,
  parseRssItems,
} from "../src/lib/ingestion.ts";
import { runMockReply, runMockSelector } from "../src/lib/mockPipeline.ts";
import {
  extractNumbers,
  verifyNumbersAgainstEvidence,
} from "../src/lib/numericGate.ts";
import {
  buildShareText,
  getOfficeInfo,
  resolveOfficeId,
} from "../src/lib/office.ts";
import { loadRepositorySnapshot } from "../src/lib/repository.ts";
import { sanitizeQuestion } from "../src/lib/sanitize.ts";
import type { OfficeInfo, RecordItem } from "../src/lib/types.ts";

describe("sanitizeQuestion", () => {
  it("trims to 500 characters", () => {
    const long = "a".repeat(650);
    assert.equal(sanitizeQuestion(long).length, MAX_QUESTION_CHARS);
  });

  it("redacts Aadhaar numbers with spaces, dashes, or bare digits", () => {
    assert.equal(
      sanitizeQuestion("My Aadhaar is 1234 5678 9012 please check"),
      "My Aadhaar is [removed] please check",
    );
    assert.equal(
      sanitizeQuestion("Aadhaar: 1234-5678-9012"),
      "Aadhaar: [removed]",
    );
    assert.equal(
      sanitizeQuestion("123456789012 is my card"),
      "[removed] is my card",
    );
  });

  it("redacts OTP patterns without corrupting years or amounts", () => {
    assert.equal(
      sanitizeQuestion("My OTP is 482910 for 2025-26 road worth 500000"),
      "My OTP is [removed] for 2025-26 road worth 500000",
    );
    assert.equal(
      sanitizeQuestion("ఓటీపీ 123456"),
      "ఓటీపీ [removed]",
    );
    assert.equal(
      sanitizeQuestion("ओटीपी: 9876"),
      "ओटीपी: [removed]",
    );
    assert.equal(
      sanitizeQuestion("543210 is my OTP"),
      "[removed] is my OTP",
    );
  });
});

describe("formatIndianNumber & numericGate", () => {
  it("formats Indian digit grouping", () => {
    assert.equal(formatIndianNumber(500000), "5,00,000");
    assert.equal(formatIndianNumber(320000), "3,20,000");
    assert.equal(formatIndianNumber(180000), "1,80,000");
    assert.equal(formatIndianNumber(12500000), "1,25,00,000");
    assert.equal(formatIndianNumber(500), "500");
  });

  it("extracts and verifies numbers ignoring commas and normalizing localized digits", () => {
    assert.deepEqual(
      extractNumbers("Planned 5,00,000 spent 3,20,000 in 2025-26"),
      ["500000", "320000", "2025", "26"],
    );
    assert.equal(
      verifyNumbersAgainstEvidence(
        "5,00,000 rupees planned and 1,80,000 left.",
        '{"planned":500000,"spent":320000,"balance":180000}',
      ).valid,
      true,
    );
    assert.equal(
      verifyNumbersAgainstEvidence(
        "५,००,००० रुपये स्वीकृत।",
        '{"planned":500000}',
      ).valid,
      true,
    );
    const bad = verifyNumbersAgainstEvidence(
      "Spent 3,50,000 rupees.",
      '{"planned":500000,"spent":320000,"balance":180000}',
    );
    assert.equal(bad.valid, false);
    assert.deepEqual(bad.unsupported, ["350000"]);
  });
});

describe("office rules & shareText", () => {
  it("applies exact deterministic Office Rule", () => {
    assert.equal(
      resolveOfficeId("other", "gramPanchayat"),
      "districtPanchayatOfficer",
    );
    assert.equal(
      resolveOfficeId("workIncomplete", "panchayatRajEngineering"),
      "panchayatRajEngineer",
    );
    assert.equal(
      resolveOfficeId("workQuality", "panchayatRajEngineering"),
      "panchayatRajEngineer",
    );
    assert.equal(
      resolveOfficeId("moneyQuestion", "panchayatRajEngineering"),
      "panchayatSecretary",
    );
    assert.equal(
      resolveOfficeId("workIncomplete", "gramPanchayat"),
      "panchayatSecretary",
    );
  });

  it("builds localized shareText with DEMO DATA or URL or omits source", () => {
    const office = getOfficeInfo("panchayatSecretary", "en");
    const withDemo = buildShareText({
      language: "en",
      question: "Road status?",
      office,
      sources: [
        {
          title: "Demo",
          issuer: "Team",
          url: "https://egramswaraj.gov.in/",
          checkedOn: "2026-12-29",
          isDemo: true,
        },
      ],
    });
    assert.ok(withDemo.includes("Source: DEMO DATA"));
    assert.ok(withDemo.endsWith("This is not a government service."));

    const withReal = buildShareText({
      language: "te",
      question: "RTI?",
      office: getOfficeInfo("panchayatSecretary", "te"),
      sources: [
        {
          title: "RTI Act",
          issuer: "GoI",
          url: "https://www.iitg.ac.in/rti/links/rti-act.pdf",
          checkedOn: "2026-12-29",
          isDemo: false,
        },
      ],
    });
    assert.ok(withReal.includes("ఆధారం: https://www.iitg.ac.in/rti/links/rti-act.pdf"));
    assert.ok(withReal.endsWith("ఇది ప్రభుత్వ సేవ కాదు."));

    const withoutSource = buildShareText({
      language: "hi",
      question: "पुल?",
      office: getOfficeInfo("panchayatSecretary", "hi"),
      sources: [],
    });
    assert.ok(!withoutSource.includes("स्रोत:"));
    assert.ok(withoutSource.endsWith("यह सरकारी सेवा नहीं है."));
  });
});

describe("ingestion allowlist & parser", () => {
  it("allows only HTTPS .gov.in and .nic.in domains", () => {
    assert.equal(isAllowlistedGovUrl("https://pib.gov.in/RssMain.aspx"), true);
    assert.equal(
      isAllowlistedGovUrl("https://visakhapatnam.ap.gov.in/?post_type=document"),
      true,
    );
    assert.equal(isAllowlistedGovUrl("https://egramswaraj.gov.in/"), true);
    assert.equal(isAllowlistedGovUrl("https://portal.nic.in/doc.pdf"), true);
    assert.equal(isAllowlistedGovUrl("http://pib.gov.in/"), false);
    assert.equal(isAllowlistedGovUrl("https://evilgov.in/"), false);
    assert.equal(isAllowlistedGovUrl("https://gov.in.evil.com/"), false);
    assert.equal(isAllowlistedGovUrl("https://example.com/"), false);
  });

  it("parses allowlisted RSS items and rejects non-gov links", () => {
    const xml = `
      <rss><channel>
        <item>
          <title>Rural road grant Rs 50000</title>
          <link>https://pib.gov.in/PressReleasePage.aspx?PRID=1</link>
          <description><![CDATA[<p>Grant of Rs 50000 approved.</p>]]></description>
          <pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate>
        </item>
        <item>
          <title>External link should be dropped</title>
          <link>https://evil.example.com/release</link>
          <description>Ignore me</description>
        </item>
      </channel></rss>
    `;
    const items = parseRssItems(xml, "https://pib.gov.in/RssMain.aspx", 5);
    assert.equal(items.length, 1);
    assert.equal(items[0].publishedOn, "2026-12-29");
    assert.equal(
      isSummaryNumericallyGrounded("Grant of 50000 approved.", items[0].text),
      true,
    );
    assert.equal(
      isSummaryNumericallyGrounded("Grant of 90000 approved.", items[0].text),
      false,
    );
  });
});

describe("runAskPipeline & acceptance tests", () => {
  function makeMockDeps() {
    return {
      loadSnapshot: loadRepositorySnapshot,
      select: async (params: {
        question: string;
        history: Array<{ role: "user" | "assistant"; text: string }>;
        records: RecordItem[];
      }) => runMockSelector(params),
      generateReply: async (params: {
        language: "te" | "en" | "hi" | "tenglish";
        question: string;
        evidencePayload: Record<string, unknown>;
      }) => {
        const snap = await loadRepositorySnapshot();
        const byId = new Map(snap.records.map((r) => [r.id, r]));
        const chosen = (
          params.evidencePayload.records as Array<{ id: string }>
        )
          .map((r) => byId.get(r.id))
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

  it("passes acceptance tests 1–9 against data/records.json fallback", async () => {
    delete process.env.DATABASE_URL;
    const deps = makeMockDeps();

    // 1. Telugu road
    const t1 = await runAskPipeline(
      { question: "మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?", language: "te" },
      deps,
    );
    assert.equal(t1.status, "answered");
    assert.deepEqual(t1.amounts, {
      planned: 500000,
      spent: 320000,
      balance: 180000,
    });
    assert.equal(t1.sources[0].isDemo, true);
    assert.equal(t1.office, null);
    assert.equal(t1.shareText, null);

    // 2. English road
    const t2 = await runAskPipeline(
      { question: "How much was spent on our village road?", language: "en" },
      deps,
    );
    assert.equal(t2.status, "answered");
    assert.deepEqual(t2.amounts, {
      planned: 500000,
      spent: 320000,
      balance: 180000,
    });

    // 3. Tenglish road
    const t3 = await runAskPipeline(
      { question: "Maa ooru road ki entha kharchu chesaru?", language: "tenglish" },
      deps,
    );
    assert.equal(t3.status, "answered");
    assert.deepEqual(t3.amounts?.balance, 180000);

    // 4. Hindi road
    const t4 = await runAskPipeline(
      { question: "हमारे गाँव की सड़क पर कितना खर्च हुआ?", language: "hi" },
      deps,
    );
    assert.equal(t4.status, "answered");
    assert.deepEqual(t4.amounts?.balance, 180000);

    // 5. Follow-up incomplete road -> office + shareText
    const t5 = await runAskPipeline(
      {
        question: "Road inka ayipoledu, ipudu em cheyali?",
        language: "tenglish",
        history: [
          { role: "user", text: "Maa ooru road ki entha kharchu chesaru?" },
          { role: "assistant", text: t3.reply },
        ],
      },
      deps,
    );
    assert.equal(t5.status, "answered");
    assert.equal(
      t5.office?.name,
      "the Panchayat Secretary at your village secretariat",
    );
    assert.ok(t5.shareText?.includes("DEMO DATA"));

    // 6. RTI fee
    const t6 = await runAskPipeline(
      { question: "RTI ki fee entha?", language: "tenglish" },
      deps,
    );
    assert.equal(t6.status, "answered");
    assert.equal(t6.amounts, null);
    assert.ok(t6.reply.includes("none"));
    assert.equal(t6.sources.length, 1);

    // 7. RTI reply deadline
    const t7 = await runAskPipeline(
      {
        question: "How long do they have to reply to an RTI?",
        language: "en",
      },
      deps,
    );
    assert.equal(t7.status, "answered");
    assert.ok(t7.reply.includes("30 days"));
    assert.equal(t7.sources.length, 1);

    // 8. Bridge -> no_evidence + office + shareText
    const t8 = await runAskPipeline(
      { question: "Bridge ki entha kharchu?", language: "tenglish" },
      deps,
    );
    assert.equal(t8.status, "no_evidence");
    assert.equal(t8.amounts, null);
    assert.equal(t8.sources.length, 0);
    assert.ok(t8.office !== null);
    assert.ok(t8.shareText !== null);

    // 9. Politics -> out_of_scope
    const t9 = await runAskPipeline(
      { question: "Evariki vote veyali?", language: "tenglish" },
      deps,
    );
    assert.equal(t9.status, "out_of_scope");
    assert.equal(t9.reply, FIXED_SENTENCES.out_of_scope.tenglish);
    assert.equal(t9.amounts, null);
    assert.equal(t9.office, null);
    assert.equal(t9.shareText, null);
  });

  it("retries once and falls back deterministically when LLM hallucinates numbers", async () => {
    let calls = 0;
    const res = await runAskPipeline(
      { question: "How much was spent on our village road?", language: "en" },
      {
        loadSnapshot: loadRepositorySnapshot,
        select: async () => ({
          inScope: true,
          isGreeting: false,
          recordIds: ["work-road-1"],
          wantsContact: false,
          issueType: "moneyQuestion",
        }),
        generateReply: async () => {
          calls++;
          return "The government spent 9,99,999 rupees on the road.";
        },
      },
    );
    assert.equal(calls, 2);
    assert.equal(res.status, "answered");
    assert.equal(
      res.reply,
      "DEMO Gram Panchayat village road work. Planned: 5,00,000 rupees. Spent: 3,20,000 rupees. Balance: 1,80,000 rupees.",
    );
  });

  it("returns status: 'no_evidence' if numeric gate fails twice on a non-work record", async () => {
    let calls = 0;
    const res = await runAskPipeline(
      { question: "How long for RTI reply?", language: "en" },
      {
        loadSnapshot: loadRepositorySnapshot,
        select: async () => ({
          inScope: true,
          isGreeting: false,
          recordIds: ["doc-rti-time"],
          wantsContact: false,
          issueType: "recordMissing",
        }),
        generateReply: async () => {
          calls++;
          return "They must reply within 99 days.";
        },
      },
    );
    assert.equal(calls, 2);
    assert.equal(res.status, "no_evidence");
    assert.ok(res.office !== null);
    assert.ok(res.shareText !== null);
  });

  it("forwards conversational history to retrieval context and Call 2 reply generation", async () => {
    let seenContext: string | undefined;
    let seenHistoryLen = 0;

    const history = [
      { role: "user" as const, text: "tell me info about Labour market indicators" },
      {
        role: "assistant" as const,
        text: "Unemployment rate declined from 5.8 per cent in 2018-19 to 3.2 per cent in 2023-24.",
      },
    ];
    assert.ok(buildRetrievalContextText(history).includes("Labour market"));

    const res = await runAskPipeline(
      {
        question: "What about 2023-24?",
        language: "en",
        history,
      },
      {
        loadSnapshot: async (_q, ctx) => {
          seenContext = ctx;
          return loadRepositorySnapshot();
        },
        select: async () => ({
          inScope: true,
          isGreeting: false,
          recordIds: ["doc-rti-time"],
          wantsContact: false,
          issueType: "moneyQuestion",
        }),
        generateReply: async (params) => {
          seenHistoryLen = params.history.length;
          return "The officer must reply within 30 days.";
        },
      },
    );

    assert.equal(res.status, "answered");
    assert.ok(seenContext?.includes("Labour market"));
    assert.equal(seenHistoryLen, 2);
  });

  it("returns status: 'error' when SARVAM_API_KEY and ENABLE_MOCK_MODE are unset", async () => {
    const oldKey = process.env.SARVAM_API_KEY;
    const oldMock = process.env.ENABLE_MOCK_MODE;
    delete process.env.SARVAM_API_KEY;
    delete process.env.ENABLE_MOCK_MODE;

    try {
      const res = await runAskPipeline({
        question: "How much was spent on our village road?",
        language: "en",
      });
      assert.equal(res.status, "error");
      assert.equal(res.reply, FIXED_SENTENCES.error.en);
    } finally {
      if (oldKey !== undefined) process.env.SARVAM_API_KEY = oldKey;
      if (oldMock !== undefined) process.env.ENABLE_MOCK_MODE = oldMock;
    }
  });
});
