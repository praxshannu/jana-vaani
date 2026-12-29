// The data files are what another village, department or website is added with, so mistakes in
// them are named clearly. The updater runs this before it saves what it read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkData, readData } from '../scripts/checkData.mjs';
import * as C from '../lib/constants.js';
import { CONNECT_ABOUT, CONNECT, CONNECT_PHONE, GO_TO } from '../lib/constants.js';
import { NO_NATIONAL_RECORD, STATE_DEPARTMENT } from '../lib/national.js';

test('the data in this folder has no problems', () => {
  assert.deepEqual(checkData(readData()), []);
});

const broken = (change) => {
  const data = structuredClone(readData());
  change(data);
  return checkData(data).join('\n');
};

test('each mistake is reported with the file and the entry', () => {
  assert.match(broken((d) => delete d.place.village.hi), /place\.json: village\.hi is missing/);
  assert.match(broken((d) => d.records.push({ ...d.records[0] })), /records\.json: id .+ is used twice/);
  assert.match(broken((d) => (d.records[0].planned = '5 lakh')), /records\.json: .+ planned must be a number or null/);
  assert.match(broken((d) => delete d.records[0].source.url), /records\.json: .+ source\.url is missing/);
  assert.match(broken((d) => d.watchlist.push({ url: 'https://example.com/', kb: 'ap' })), /watchlist\.json: .+ \.gov\.in or \.nic\.in/);
  assert.match(broken((d) => d.watchlist.push({ url: 'https://x.gov.in/', kb: 'ap', match: '(' })), /watchlist\.json: .+ match is not a valid pattern/);
  assert.match(broken((d) => d.departments.departments.push({ ...d.departments.departments[0] })), /departments\.json: code .+ is used twice/);
  assert.match(broken((d) => d.place.spendingChecked.works.push('999')), /place\.json: checked work 999 is not in records\.json/);
});

// Adding a language means adding it to shared/languages.json; this then lists what still needs words.
test('every fixed sentence exists in every language', () => {
  const sentences = Object.entries(C).filter(([, v]) => v && typeof v === 'object' && 'te' in v);
  sentences.push(['NO_NATIONAL_RECORD', NO_NATIONAL_RECORD], ['STATE_DEPARTMENT', STATE_DEPARTMENT], ['CONNECT', CONNECT], ['CONNECT_PHONE', CONNECT_PHONE], ['CONNECT_ABOUT', CONNECT_ABOUT], ['GO_TO', GO_TO]);
  sentences.push(...Object.entries(C.BECAUSE), ...Object.entries(C.STEPS));
  for (const [name, byLanguage] of sentences) {
    for (const language of Object.keys(C.LANGUAGES)) assert.ok(byLanguage[language], `${name}.${language}`);
  }
});

test('half translated wording, an unknown department or a scheme with no quote is named', () => {
  const data = readData();
  const problems = checkData({
    ...data,
    terms: [{ id: 't', name: { en: 'x', te: 'x', hi: 'x' }, meaning: { en: 'x', te: 'x' } }],
    lines: [...data.lines, { id: 'zoo', department: 'ZZZ', lines: [], name: { en: 'z', te: 'z', hi: 'z' } }],
    needs: [{ id: 'n', name: { en: 'x', te: 'x', hi: 'x' }, schemes: [{ name: 'S', department: 'PRR', doc: 'd', about: { en: 'x', te: 'x', hi: 'x' } }] }],
  }).join('\n');
  for (const said of ['terms.json: t meaning hi is missing', 'zoo names ZZZ', 'zoo has no budget line', 'S needs a document and a quote']) assert.ok(problems.includes(said), said);
});
