import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appendCallTurn,
  getOrCreateCallSession,
  getPhoneAudio,
  setCallLanguage,
  storePhoneAudio,
} from "../src/lib/phoneSession.ts";
import {
  buildAnswerAndLoopTwiml,
  buildLanguageMenuTwiml,
  buildSpokenPhoneText,
  dtmfDigitToLanguage,
  escapeXml,
} from "../src/lib/phoneTwiml.ts";

describe("phone channel helpers", () => {
  it("maps DTMF keypad digits to languages", () => {
    assert.equal(dtmfDigitToLanguage("1"), "te");
    assert.equal(dtmfDigitToLanguage("2"), "en");
    assert.equal(dtmfDigitToLanguage("3"), "hi");
    assert.equal(dtmfDigitToLanguage("9"), null);
    assert.equal(dtmfDigitToLanguage(null), null);
  });

  it("escapes XML safely in TwiML", () => {
    assert.equal(
      escapeXml('Road & Drain <"2025">'),
      "Road &amp; Drain &lt;&quot;2025&quot;&gt;",
    );
    const menu = buildLanguageMenuTwiml("https://example.com/api/phone/voice");
    assert.ok(menu.includes('<Gather numDigits="1"'));
    assert.ok(menu.includes("తెలుగు కోసం 1 నొక్కండి"));
    assert.ok(menu.includes("For English, press 2."));
    assert.ok(menu.includes("हिंदी के लिए 3 दबाएँ।"));
  });

  it("maintains per-call conversational memory capped to 6 messages", () => {
    const sid = `CA-test-${Date.now()}`;
    setCallLanguage(sid, "en");
    appendCallTurn(sid, "Q1", "A1");
    appendCallTurn(sid, "Q2", "A2");
    appendCallTurn(sid, "Q3", "A3");
    appendCallTurn(sid, "Q4", "A4");

    const session = getOrCreateCallSession(sid);
    assert.equal(session.language, "en");
    assert.equal(session.history.length, 6);
    assert.equal(session.history[0].text, "Q2");
    assert.equal(session.history[5].text, "A4");
  });

  it("stores and serves short-lived MP3 audio clips", () => {
    const fakeMp3 = Buffer.from("ID3-test-audio").toString("base64");
    const id = storePhoneAudio(fakeMp3, "audio/mpeg");
    const fetched = getPhoneAudio(id);
    assert.ok(fetched !== null);
    assert.equal(fetched.mimeType, "audio/mpeg");
    assert.equal(fetched.buffer.toString("utf8"), "ID3-test-audio");
  });

  it("appends office name and carry items to spoken phone reply without changing digits", () => {
    const spoken = buildSpokenPhoneText(
      {
        status: "answered",
        reply: "3,20,000 rupees were spent.",
        amounts: null,
        sources: [],
        office: {
          name: "the Panchayat Secretary at your village secretariat",
          phone: null,
          carry: ["work name and year", "a photo of the road"],
        },
        shareText: null,
        lastUpdated: null,
      },
      "en",
    );
    assert.ok(spoken.includes("3,20,000 rupees were spent."));
    assert.ok(spoken.includes("the Panchayat Secretary at your village secretariat"));
    assert.ok(spoken.includes("Please carry: work name and year, a photo of the road."));

    const twiml = buildAnswerAndLoopTwiml({
      answerAudioUrl: "https://example.com/api/phone/audio/abc",
      answerFallbackText: spoken,
      language: "en",
      respondUrl: "https://example.com/api/phone/respond",
    });
    assert.ok(twiml.includes("<Play>https://example.com/api/phone/audio/abc</Play>"));
    assert.ok(twiml.includes('<Record maxLength="20"'));
  });
});
