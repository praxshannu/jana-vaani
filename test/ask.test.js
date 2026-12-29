import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import { redact } from '../lib/text.js';
import { FOLLOW_UP } from '../lib/constants.js';
import { fakeSarvam, pick, post } from './helpers.js';

const SECRETARY = 'the Panchayat Secretary at your village secretariat';
const GOOD = 'This is sample data. 1,00,000 rupees were planned and 90,000 spent, so 10,000 remains.';
const run = async (body) => (await post(ask, body)).json();
const q = (question, language = 'en', extra) => ({ question, language, ...extra });

test('a work with spending returns amounts, source and no office', async () => {
  fakeSarvam(pick(), GOOD);
  const r = await run(q('Tell me about activity 22'));
  assert.equal(r.status, 'answered');
  assert.ok(r.reply.includes(GOOD), r.reply);
  assert.deepEqual(r.amounts, { planned: 100000, spent: 90000, balance: 10000 });
  assert.equal(r.sources.length, 1);
  assert.equal(r.sources[0].isDemo, true);
  assert.equal(r.office, null);
  assert.equal(r.shareText, null);
  assert.ok('lastUpdated' in r);
  assert.deepEqual(Object.keys(r), ['status', 'reply', 'amounts', 'sources', 'office', 'shareText', 'lastUpdated', 'decision']);
});

test('LLM calls use the PRD model settings', async () => {
  const calls = fakeSarvam(pick(), GOOD);
  await run(q('item 22?'));
  assert.equal(calls[0].url, 'https://api.sarvam.ai/v1/chat/completions');
  assert.equal(calls[0].init.headers['api-subscription-key'], 'test-key');
  assert.equal(calls[0].body.model, 'sarvam-105b');
  assert.equal(calls[0].body.temperature, 0);
  assert.equal(calls[0].body.reasoning_effort, null);
  assert.equal(calls[0].body.response_format.json_schema.strict, true);
});

test('greeting uses the fixed sentence with one call', async () => {
  const calls = fakeSarvam(pick({ isGreeting: true, recordIds: [] }));
  const r = await run(q('నమస్తే', 'te'));
  assert.equal(r.status, 'answered');
  assert.match(r.reply, /^నమస్కారం! నేను మీ జనవాణి/);
  assert.equal(calls.length, 1);
});

test('out of scope has no amounts, sources or office', async () => {
  fakeSarvam(pick({ inScope: false, recordIds: [], wantsContact: true }));
  const r = await run(q('Evariki vote veyali?', 'tenglish'));
  assert.equal(r.status, 'out_of_scope');
  assert.equal(r.amounts, null);
  assert.deepEqual(r.sources, []);
  assert.equal(r.office, null);
  assert.equal(r.shareText, null);
});

test('no record gives no_evidence with office and share text', async () => {
  fakeSarvam(pick({ recordIds: ['made-up-id'] }));
  const r = await run(q('How much was spent on the temple?'));
  assert.equal(r.status, 'no_evidence');
  assert.equal(r.reply, `I cannot find evidence for that in the government records I have. Please contact ${SECRETARY}.`);
  assert.deepEqual(r.office, { name: SECRETARY, phone: null, carry: ['work name and year', 'a photo of the work'] });
  assert.equal(r.shareText, `JANA VAANI\nQuestion: How much was spent on the temple?\nContact: ${SECRETARY}\nCarry: work name and year, a photo of the work\nThis is not a government service.`);
});

test('issueType other about the village goes to the District Panchayat Officer', async () => {
  fakeSarvam(pick({ recordIds: [], issueType: 'other' }));
  const r = await run(q('what about the lighthouse in our village?'));
  assert.equal(r.office.name, 'the District Panchayat Officer');
});

test('asking whom to contact adds office and Telugu share text share text that says DEMO DATA', async () => {
  fakeSarvam(pick({ wantsContact: true, issueType: 'workIncomplete' }), 'పని ఇంకా జరుగుతోంది.');
  const r = await run(q('పని ఇంకా అవ్వలేదు', 'te'));
  assert.equal(r.status, 'answered');
  assert.equal(r.office.name, 'మీ గ్రామ సచివాలయంలోని పంచాయతీ కార్యదర్శి');
  assert.match(r.shareText, /\nప్రశ్న: పని ఇంకా అవ్వలేదు\nసంప్రదించండి: /);
  assert.match(r.shareText, /\nఆధారం: DEMO DATA\nఇది ప్రభుత్వ సేవ కాదు$/);
});

test('an invented number is retried once', async () => {
  const calls = fakeSarvam(pick(), 'You were cheated of 999 rupees.', GOOD);
  const r = await run(q('item 22?'));
  assert.ok(r.reply.includes(GOOD), r.reply);
  assert.equal(calls.length, 3);
});

test('two bad replies use the fallback sentence', async () => {
  fakeSarvam(pick(), '999 rupees', '5 lakh rupees');
  const r = await run(q('item 22?'));
  assert.equal(r.status, 'answered');
  assert.ok(r.reply.includes('Maintenance of Street Lights. Planned: 1,00,000 rupees. Spent: 90,000 rupees. Balance: 10,000 rupees.'), r.reply);
});

test('Telugu digits are checked like English digits', async () => {
  fakeSarvam(pick(), '౯౯౯ రూపాయలు', '९०००० रुपये खर्च');
  const r = await run(q('item 22?', 'hi'));
  assert.ok(r.reply.includes('९०००० रुपये खर्च'), r.reply);
});

test('bad replies with no work amounts become no_evidence', async () => {
  fakeSarvam(pick({ recordIds: ['doc-rti-time'] }), '99 days', '99 days');
  const r = await run(q('RTI time?'));
  assert.equal(r.status, 'no_evidence');
  assert.equal(r.amounts, null);
  assert.deepEqual(r.sources, []);
  assert.ok(r.office);
});

test('RTI answer has a source and no amounts', async () => {
  fakeSarvam(pick({ recordIds: ['doc-rti-time'], issueType: 'other' }), 'They must reply within 30 days.');
  const r = await run(q('How long do they have to reply to an RTI?'));
  assert.equal(r.status, 'answered');
  assert.equal(r.amounts, null);
  assert.match(r.sources[0].url, /rti-act\.pdf$/);
});

test('Aadhaar and OTP in history never reach the AI', async () => {
  const calls = fakeSarvam(pick(), GOOD);
  await run(q('item 22?', 'en', { history: [{ role: 'user', text: 'my aadhaar 1234 5678 9012 and OTP is 445566' }] }));
  const sent = JSON.stringify(calls.map((c) => c.body));
  assert.doesNotMatch(sent, /1234 5678 9012|445566/);
  assert.match(sent, /\[removed\]/);
});

test('redact handles local digits and keeps amounts', () => {
  assert.equal(redact('౧౨౩౪౫౬౭౮౯౦౧౨'), '[removed]');
  assert.equal(redact('ఓటీపీ 4455'), 'ఓటీపీ [removed]');
  assert.equal(redact('spent 320000 in 2025'), 'spent 320000 in 2025');
});

test('question is cut to 500 characters and history to the last 6', async () => {
  const calls = fakeSarvam(pick({ recordIds: [] }));
  const history = Array.from({ length: 9 }, (_, i) => ({ role: 'user', text: `turn${i}` }));
  await run(q('a'.repeat(600), 'en', { history }));
  const sent = calls[0].body.messages.at(-1).content;
  assert.ok(sent.includes('a'.repeat(500)) && !sent.includes('a'.repeat(501)));
  assert.ok(sent.includes('turn3') && !sent.includes('turn2'));
});

test('bad input is HTTP 400', async () => {
  fakeSarvam();
  for (const body of ['not json', 'null', {}, q('  '), q('hi', 'fr'), q(5)]) {
    const res = await post(ask, body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.deepEqual(await res.json(), { error: 'badRequest' });
  }
});

test('AI failure is HTTP 200 with status error', async () => {
  fakeSarvam(new Response('no', { status: 500 }));
  const res = await post(ask, q('item 22?', 'te'));
  assert.equal(res.status, 200);
  const r = await res.json();
  assert.equal(r.status, 'error');
  assert.equal(r.reply, 'ఏదో పొరపాటు జరిగింది. దయచేసి మళ్ళీ ప్రయత్నించండి.');
});

test('OPTIONS and responses allow any origin', async () => {
  const res = await ask.fetch(new Request('http://x/api/ask', { method: 'OPTIONS' }));
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  fakeSarvam();
  assert.equal((await post(ask, {})).headers.get('access-control-allow-origin'), '*');
});

test('a work with no recorded spending is answered without an amounts card', async () => {
  const reply = 'This is sample data. 11,53,000 rupees are planned. No spending is recorded on eGramSwaraj.';
  const calls = fakeSarvam(pick({ recordIds: ['work-road-122284576'] }), reply);
  const r = await run(q('item 46?'));
  assert.equal(r.status, 'answered');
  assert.ok(r.reply.includes(reply), r.reply);
  assert.equal(r.amounts, null);
  assert.match(r.sources[0].title, /activity 122284576$/);
  const [system, user] = calls[1].body.messages;
  assert.match(system.content, /If spent is null, never say nothing was spent/);
  assert.match(user.content, /"spent":null/);
  assert.doesNotMatch(user.content, /"balance"/);
});

// Seen with real Sarvam: the AI asked a question although the prompt says not to.
const RTI = 'How long do they have to reply to an RTI?';
const rtiPick = () => pick({ recordIds: ['doc-rti-time'], issueType: 'other' });

test('a question the AI adds at the end is removed, so only the follow-up is asked', async () => {
  fakeSarvam(rtiPick(), 'ఆర్టీఐ కి 30 రోజుల్లో జవాబు ఇవ్వాలి. మీకు ఇంకా ఏమైనా వివరాలు కావాలా?');
  const r = await run(q(RTI, 'te'));
  assert.equal(r.reply, `ఆర్టీఐ కి 30 రోజుల్లో జవాబు ఇవ్వాలి. ${FOLLOW_UP.te}`);
});

test('a short form like Rs. does not leave half a question behind', async () => {
  fakeSarvam(rtiPick(), 'The officer must reply within 30 days. Do you want the Rs. 10 fee rule too? Shall I go on?');
  const r = await run(q(RTI));
  assert.equal(r.reply, `The officer must reply within 30 days. ${FOLLOW_UP.en}`);
});

test('a reply that is only a question is asked for again', async () => {
  const calls = fakeSarvam(rtiPick(), 'Do you want details?', 'The officer must reply within 30 days.');
  const r = await run(q(RTI));
  assert.equal(r.reply, `The officer must reply within 30 days. ${FOLLOW_UP.en}`);
  assert.equal(calls.length, 3);
});
