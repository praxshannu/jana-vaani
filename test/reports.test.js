// The citizen's view of a report: seven parts, three languages, every figure on the page it names.
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import reports from '../api/reports.js';
import { allDocuments, heldBack } from '../lib/documents.js';
import { latest, moneyFor, subjectById } from '../lib/reports/money.js';
import { reportList, reportView, sameLineOtherAmount } from '../lib/reports/view.js';

const usable = allDocuments.filter((d) => !heldBack(d));
const family = (name) => usable.filter((d) => d.family === name);
const health = usable.find((d) => d.family === 'budget' && /Health/.test(d.title) && d.period === '2026-27');
const get = async (query = '') => reports.fetch(new Request(`http://x/api/reports${query}`));
const SCRIPT = { te: /[\u0c00-\u0c7f]{3}/, hi: /[\u0900-\u097f]{3}/, en: /[a-z]{3}/i };
const flat = (s) => s.replace(/\s+/g, ' ');

// "This year" and "last year" must mean the same on every day the tests run.
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-30T06:00:00Z') });

test('every usable report has all seven parts in Telugu, English and Hindi', () => {
  assert.ok(usable.length > 150);
  for (const doc of usable) {
    for (const language of ['te', 'en', 'hi']) {
      const v = reportView(doc, language);
      for (const part of ['says', 'matters', 'uncertain']) {
        assert.ok(v[part].length, `${doc.id} ${language} ${part}`);
        for (const line of v[part]) assert.match(line, SCRIPT[language], `${doc.id} ${language} ${part}: ${line}`);
      }
      assert.ok(v.steps.length && v.source.url.startsWith('https://') && v.source.pages.length, doc.id);
      assert.ok(v.changes.length, `${doc.id} says what changed, or that nothing can be compared`);
      assert.doesNotMatch([...v.says, ...v.matters, ...v.changes, ...v.uncertain, ...v.steps.map((s) => s.text)].join(' '), /undefined|NaN|\{\w+\}|\bnull\b/, doc.id);
    }
  }
});

test('every figure shown is printed on the page it names', () => {
  let checked = 0;
  for (const doc of usable) {
    for (const n of reportView(doc, 'en').numbers) {
      const page = doc.pages.find((p) => p.page === n.page);
      assert.ok(page && flat(page.text).includes(flat(n.raw)), `${doc.title}: ${n.raw} on page ${n.page}`);
      assert.ok(n.url.endsWith(`#page=${n.page}`));
      checked++;
    }
  }
  assert.ok(checked > 300, `checked ${checked}`);
});

test('a budget paper: planned, revised and spent are named, and the share is out of ₹100', () => {
  const v = reportView(health, 'en');
  const stages = v.numbers.map((n) => `${n.stage} ${n.year}`);
  assert.deepEqual(stages.slice(0, 4), ['budget 2026-27', 'budget 2025-26', 'revised 2025-26', 'actual 2024-25']);
  assert.match(v.numbers[0].meaning, /Out of every ₹100/);
  const share = (moneyFor(subjectById('HMF'), 'budget', '2026-27').crore / latest(subjectById('state'), 'budget').crore) * 100;
  assert.ok(v.numbers[0].meaning.includes(share.toFixed(1)));
  assert.match(v.changes[0], /2025-26.*2026-27/s);
  assert.ok(v.uncertain.some((u) => /district or village/.test(u)));
});

test('a report of which we hold a part says how much', () => {
  assert.ok(reportView(health, 'en').uncertain.some((u) => /5 of (?:its )?115 pages/.test(u)));
});

test('an audit report never calls a finding proof, in any language', () => {
  assert.ok(family('audit').length >= 8);
  for (const doc of family('audit')) {
    assert.match(reportView(doc, 'en').says.join(' '), /not proof/);
    assert.match(reportView(doc, 'te').says.join(' '), /రుజువు కాదు/);
    assert.match(reportView(doc, 'hi').says.join(' '), /सबूत नहीं/);
    assert.ok(reportView(doc, 'en').uncertain.some((u) => /each finding|findings/.test(u)));
  }
});

test('the survey shows the figures of the district that was asked for, and of no village', () => {
  const [survey] = family('survey');
  const v = reportView(survey, 'en', { district: 'Guntur' });
  assert.ok(v.numbers.some((n) => /Guntur/.test(n.label) && n.stage === 'released' && n.crore === 972.03));
  assert.ok(v.numbers.every((n) => !n.district || n.district === 'Guntur'));
  assert.ok(v.uncertain.some((u) => /village/.test(u)));
});

test('a page with rules shows its own words, marked as the official text', () => {
  const pension = usable.find((d) => d.id === 'page-e247eff464');
  const v = reportView(pension, 'te');
  assert.ok(v.quotes.length);
  for (const q of v.quotes) assert.ok(flat(pension.pages.find((p) => p.page === q.page).text).includes(flat(q.text)));
  assert.deepEqual(v.numbers.map((n) => n.raw).slice(0, 3), ['Rs.4000/-', 'Rs.6000/-', 'Rs.10,000/-']);
  assert.match(v.numbers[1].label, /Disabled Persons.*Rs\.6000/);
});

test('a changed page says so, with the date', () => {
  const doc = { ...usable.find((d) => d.id === 'page-e247eff464'), version: 2, changedOn: '2026-12-20', review: { reason: 'figuresChanged', blocking: false, since: '2026-12-20' } };
  assert.match(reportView(doc, 'en').changes.join(' '), /2026-12-20/);
  assert.match(reportView(doc, 'en').changes.join(' '), /figure/i);
});

test('two papers disagree only when nearly the same line has another amount', () => {
  const paper = (id, text) => ({ id, title: id, department: 'REV', family: 'service', pages: [{ page: 1, text }] });
  const a = paper('A', 'Fee for registration of a society under the Act is Rs.200 only');
  assert.equal(sameLineOtherAmount(a, [paper('B', 'Fee for registration of a society under the Act is Rs. 500 only')]).figure, 'Rs. 500');
  assert.equal(sameLineOtherAmount(a, [paper('B', 'Fee for registration of a society under the Act is Rs. 200/- only')]), null, 'the same amount');
  assert.equal(sameLineOtherAmount(a, [paper('B', 'Fee for registration of a chit fund under the Act is Rs. 500 only')]), null, 'another subject');
  assert.equal(sameLineOtherAmount(a, [paper('B', 'Fee for registration of a society under the Act: Rs. 500 for 10 members, Rs. 900 above')]), null, 'two amounts are a scale');
});

test('the list: every department has a report, and what cannot be collected is said', () => {
  const list = reportList();
  assert.equal(list.reports.length, usable.length);
  assert.ok(list.reports.every((r) => r.id && r.title && r.family && r.department));
  assert.equal(list.departments.length, 35);
  for (const d of list.departments) assert.ok(d.reports.length, `${d.code} has no report`);
  assert.ok(list.gaps.some((g) => /CAG/.test(g.name) && g.reason));
  assert.ok(list.gaps.some((g) => /District hand books/.test(g.name)));
});

test('the API: a list, one report, a wrong id and a wrong language', async () => {
  const all = await get();
  assert.equal(all.status, 200);
  assert.ok((await all.json()).reports.length > 150);
  const one = await (await get(`?id=${health.id}&language=hi&district=Guntur`)).json();
  assert.equal(one.id, health.id);
  assert.match(one.says[0], SCRIPT.hi);
  assert.equal((await get('?id=nothing')).status, 404);
  assert.equal((await get(`?id=${health.id}&language=xx`)).status, 400);
});
