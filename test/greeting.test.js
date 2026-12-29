// The greeting and follow-up question, the same on the backend, web, Android and PRD.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ask from '../api/ask.js';
import * as C from '../lib/constants.js';
import { fakeSarvam, pick, post } from './helpers.js';

const file = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const run = async (question, language = 'en') => (await post(ask, { question, language })).json();

test('the Telugu greeting and follow-up question are the given words', () => {
  assert.equal(C.GREETING.te, 'నమస్కారం! నేను మీ జనవాణి. చెప్పండి, మీకు ఏ సహాయం కావాలి?');
  assert.equal(C.FOLLOW_UP.te, 'నేను మీకు ఏ విషయంలో సహాయం చేయగలను?');
});

test('Android and the PRD use the backend greeting and out of scope sentences', () => {
  const kotlin = file('../android/app/src/main/java/in/janavaani/app/data/FixedSentences.kt');
  const prd = file('../JANA_VAANI_PRD.md');
  for (const sentences of [C.GREETING, C.OUT_OF_SCOPE]) {
    for (const [language, text] of Object.entries(sentences)) {
      assert.ok(kotlin.includes(`"${text}"`), `Android ${language}: ${text}`);
      assert.ok(prd.includes(`| ${language} | ${text} |`), `PRD ${language}: ${text}`);
    }
  }
});

test('an answer from records ends with the follow-up question, and the AI asks none', async () => {
  const calls = fakeSarvam(pick({ recordIds: ['doc-rti-time'] }), 'They must reply within 30 days.');
  const r = await run('How long do they have to reply to an RTI?');
  assert.ok(r.reply.endsWith(C.FOLLOW_UP.en), r.reply);
  assert.match(calls[1].body.messages[0].content, /Ask no question/);
  fakeSarvam();
  assert.ok((await run('మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'te')).reply.endsWith(C.FOLLOW_UP.te));
});

test('a greeting has no second question', async () => {
  fakeSarvam(pick({ isGreeting: true, recordIds: [] }));
  assert.equal((await run('నమస్తే', 'te')).reply, C.GREETING.te);
});
