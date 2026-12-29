// Explanations written for one report are used only while the report still backs them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allDocuments } from '../lib/documents.js';
import { writtenFor } from '../lib/reports/view.js';
import { explain, waiting } from '../scripts/explainReports.mjs';
import { fakeSarvam } from './helpers.js';

const doc = { id: 'd', title: 'Survey 2024-25', period: '2024-25', version: 1, pages: [{ page: 3, text: 'Inflation increased to 7.2%, remaining above the national average of 6.1%, driven by food prices.' }] };
const good = { version: 1, quotes: ['Inflation increased to 7.2%, remaining above the national average'], en: ['Prices rose by 7.2%.'], te: ['ధరలు 7.2% పెరిగాయి.'], hi: ['दाम 7.2% बढ़े।'] };

test('a written explanation is used while its quote and figures are on the page', () => {
  assert.deepEqual(writtenFor(doc, 'te', { d: good }), { lines: good.te, pages: [3] });
  assert.equal(writtenFor({ ...doc, version: 2 }, 'en', { d: good }), null, 'the paper changed since');
  assert.equal(writtenFor(doc, 'en', { d: { ...good, quotes: ['Inflation fell to a new low this year'] } }), null, 'the quote is not there');
  assert.equal(writtenFor(doc, 'en', { d: { ...good, en: ['Prices rose by 9%.'] } }), null, 'the figure is not there');
});

test('every explanation saved now is backed by its report, in all three languages', () => {
  const { reports } = JSON.parse(readFileSync(new URL('../data/explanations.json', import.meta.url), 'utf8'));
  assert.ok(Object.keys(reports).length >= 7);
  // When an office changes its page the explanation is dropped, which is right and stops no update.
  const current = Object.entries(reports).map(([id, r]) => allDocuments.find((d) => d.id === id && (d.version ?? 1) === r.version)).filter(Boolean);
  for (const paper of current) for (const language of ['te', 'en', 'hi']) assert.ok(writtenFor(paper, language), `${paper.title} ${language}`);
});

test('the generator keeps only what the report backs, and asks again once', async () => {
  const bad = { ...good, en: ['Prices rose by 9%.'] };
  const calls = fakeSarvam(JSON.stringify(bad), JSON.stringify(good));
  assert.deepEqual((await explain(doc)).en, good.en);
  assert.equal(calls.length, 2);
  fakeSarvam(JSON.stringify(bad), JSON.stringify(bad));
  assert.equal(await explain(doc), null);
});

test('only papers with no explanation for their present version wait for one', () => {
  assert.deepEqual(waiting([doc, { ...doc, id: 'e' }], { d: good }).map((d) => d.id), ['e']);
  assert.deepEqual(waiting([{ ...doc, version: 2 }], { d: good }).map((d) => d.id), ['d']);
});
