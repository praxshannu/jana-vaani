// Jana Vaani informs and routes to any AP department; village figures are only for village questions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ask from '../api/ask.js';
import { replyRules } from '../lib/ask.js';
import * as C from '../lib/constants.js';
import { allRecords } from '../lib/records.js';
import { fakeSarvam, pick, post } from './helpers.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const run = async (question, language = 'en', extra) => (await post(ask, { question, language, ...extra })).json();
const sectorIds = (sector) => allRecords.filter((r) => r.sector === sector).map((r) => r.id).slice(0, 3);
const PLAN_FIGURES = /planned|spent|మంజూరు|स्वीकृत/i;

test('the 35 departments are loaded from data/', () => {
  const { departments, grievance } = read('../data/departments.json');
  assert.equal(departments.length, 35);
  assert.equal(new Set(departments.map((d) => d.code)).size, 35);
  assert.ok(departments.every((d) => d.code && d.name && d.name_te && d.handles));
  assert.equal(grievance.phone, '1100');
});

test('the one select call also asks for the department code', async () => {
  const calls = fakeSarvam(pick({ recordIds: [], departmentCode: 'ENE' }));
  await run('How do I get a new power connection?');
  assert.equal(calls.length, 1);
  const { schema } = calls[0].body.response_format.json_schema;
  assert.ok(schema.required.includes('departmentCode'));
  assert.equal(schema.properties.departmentCode.enum.length, 36);
  assert.ok(schema.properties.departmentCode.enum.includes('none'));
  assert.match(calls[0].body.messages[1].content, /ENE: Energy: electricity bill/);
});

// Each AI pick is deliberately wrong: it hands back village works, and code must refuse them.
test('bills, house tax, gas cylinder and farm loan never get village figures', async () => {
  for (const [question, language, sector, departmentCode] of [
    ['How much is my electricity bill?', 'en', 'Rural electrification', 'ENE'],
    ['నా కరెంట్ బిల్లు ఎంత?', 'te', 'Rural electrification', 'ENE'],
    ['Current bill entha?', 'tenglish', 'Rural electrification', 'ENE'],
    ['मेरा बिजली बिल कितना है?', 'hi', 'Rural electrification', 'ENE'],
    ['How much is my water bill?', 'en', 'Drinking water', 'MAU'],
    ['How much is house tax?', 'en', 'Rural housing', 'MAU'],
    ['ఇంటి పన్ను ఎంత?', 'te', 'Rural housing', 'MAU'],
    ['What does a gas cylinder cost?', 'en', 'Fuel and fodder', 'FCS'],
    ['गैस सिलेंडर कितने का है?', 'hi', 'Fuel and fodder', 'FCS'],
    ['How much farm loan can I get?', 'en', 'Agriculture', 'AGC'],
    ['రైతు రుణం ఎంత?', 'te', 'Agriculture', 'AGC'],
    ['bijli ka kharch kitna aayega ghar mein?', 'hi', 'Rural electrification', 'ENE'],
    ['How much should I spend on a gas connection?', 'en', 'Fuel and fodder', 'FCS'],
    ['ఇంట్లో కరెంట్ ఖర్చు ఎంత?', 'te', 'Rural electrification', 'ENE'],
    ['There is no current in my house, what should I do?', 'en', 'Rural electrification', 'ENE'],
  ]) {
    const calls = fakeSarvam(pick({ recordIds: sectorIds(sector), departmentCode }));
    const r = await run(question, language);
    assert.equal(calls.length, 1, question);
    assert.equal(r.status, 'no_evidence', question);
    assert.equal(r.amounts, null, question);
    assert.deepEqual(r.sources, [], question);
    assert.doesNotMatch(r.reply, PLAN_FIGURES, question);
    assert.match(r.reply, /1100/, question);
  }
});

test('a follow-up to a bill question still gets no village figures', async () => {
  fakeSarvam(pick({ recordIds: sectorIds('Rural electrification'), departmentCode: 'ENE' }));
  const r = await run('How much is it?', 'en', { history: [{ role: 'user', text: 'My electricity bill is high' }] });
  assert.equal(r.status, 'no_evidence');
  assert.deepEqual(r.sources, []);
});

test('a topic word with no village work or money goes to the AI, not a template', async () => {
  for (const question of [
    'electricity',
    'How much money do farmers get?',
    'How much for a house?',
    'electricity connection status',
    'కరెంట్ పని చేయడం లేదు',
    'The state highway is damaged',
    'Where is the town bus stand?',
  ]) {
    const calls = fakeSarvam(pick({ recordIds: [], departmentCode: 'TRB' }));
    const r = await run(question);
    assert.equal(calls.length, 1, question);
    assert.deepEqual(r.sources, [], question);
  }
});

test('village money questions on the same topics still use the record, with no AI', async () => {
  for (const question of ['How much was spent on electricity in our village?', 'How much was spent on agriculture?']) {
    const calls = fakeSarvam();
    const r = await run(question);
    assert.equal(calls.length, 0, question);
    assert.equal(r.status, 'answered', question);
    assert.ok(r.sources.length, question);
  }
});

test('with no record the reply names the department, what to carry and 1100', async () => {
  for (const [language, department, carry] of [
    ['en', /Energy/, /bill, card, receipt or earlier application/],
    ['te', /ఇంధన శాఖ/, /బిల్లు, కార్డు, రసీదు/],
    ['hi', /Energy/, /बिल, कार्ड, रसीद/],
    ['tenglish', /Energy/, /bill, card, receipt/],
  ]) {
    fakeSarvam(pick({ recordIds: [], departmentCode: 'ENE' }));
    const r = await run('bill?', language);
    assert.equal(r.status, 'no_evidence', language);
    assert.match(r.reply, department, language);
    assert.match(r.reply, carry, language);
    assert.match(r.reply, /1100/, language);
    assert.match(r.office.name, department, language);
    assert.equal(r.office.phone, null);
    assert.equal(r.office.carry.length, 1);
    assert.match(r.office.carry[0], carry, language);
    assert.match(r.shareText, /1100/, language);
    assert.deepEqual(Object.keys(r.office), ['name', 'phone', 'carry']);
  }
});

test('no department or an unknown code: our own words settle it, or the village sentence is kept', async () => {
  for (const departmentCode of ['none', 'XYZ', undefined]) {
    fakeSarvam(pick({ recordIds: [], departmentCode }));
    const r = await run('what about the lighthouse in our village?');
    assert.match(r.reply, /^I cannot find evidence for that/);
    assert.equal(r.office.name, 'the Panchayat Secretary at your village secretariat');
    fakeSarvam(pick({ recordIds: [], departmentCode }));
    assert.equal((await run('what about the temple?')).office.name, 'the Revenue department');
  }
});

test('a village complaint also gives 1100', async () => {
  fakeSarvam();
  const r = await run('The road is not complete, what should I do?');
  assert.match(r.reply, /Panchayat Secretary.*1100/);
  assert.match(r.shareText, /1100/);
});

test('out of scope and routing cover every department', () => {
  assert.match(C.OUT_OF_SCOPE.en, /Andhra Pradesh government departments/);
  assert.match(C.OUT_OF_SCOPE.en, /department/);
  assert.match(C.SELECT_PROMPT, /departmentCode/);
});

test('the reply is told not to guess, and a release is given as its title and date only', () => {
  assert.match(C.REPLY_PROMPT, /Never state a rule, fee, date or eligibility that is not in EVIDENCE/);
  const release = { type: 'release', text: 'x', source: { isDemo: false } };
  assert.match(replyRules([release]), /only its title and publishedOn date/);
  assert.match(replyRules([release]), /never say what changed, who it affects or what to do/);
  assert.match(replyRules([release]), /publishedOn/);
  assert.doesNotMatch(replyRules([{ type: 'document', source: {} }]), /publishedOn/);
});

test('every release in data/updates.json can be explained and linked', () => {
  const { releases } = read('../data/updates.json');
  assert.equal(new Set(releases.map((r) => r.id)).size, releases.length);
  for (const r of releases) {
    assert.equal(r.type, 'release', r.id);
    assert.ok(r.id && r.title.en && r.text && r.source.title && r.source.issuer, r.id);
    assert.match(r.source.url, /^https:\/\/[^/]+\.(gov|nic)\.in\//, r.id);
    assert.match(r.source.checkedOn, /^\d{4}-\d{2}-\d{2}$/, r.id);
    assert.ok(r.publishedOn === null || /^\d{4}-\d{2}-\d{2}$/.test(r.publishedOn), r.id);
    assert.equal(typeof r.source.isDemo, 'boolean', r.id);
  }
});

test('a contact request with no village work goes to the department, not the panchayat', async () => {
  fakeSarvam(pick({ recordIds: ['doc-rti-time'], departmentCode: 'ENE', wantsContact: true }), 'They must reply within 30 days.');
  const r = await run('whom should I ask about a new meter?');
  assert.equal(r.office.name, 'the Energy department');
});
