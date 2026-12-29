import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer } from '../lib/ask.js';
import { fakeSarvam, pick } from './helpers.js';
import { rupees } from '../lib/text.js';
import { JOURNEYS, SECTOR_QUESTIONS, SUGGESTIONS } from '../src/lib/examples.ts';
import { SECTORS, WORKS, total } from '../src/lib/explore.ts';

const ask = (question, language = 'en') => answer({ question, language, history: [] });

test('the Explore totals are the totals the chat gives', async () => {
  fakeSarvam(); // any AI call fails the test
  const r = await ask('What is the total money spent on all works in our village?');
  assert.equal(r.amounts.planned, total(WORKS.map((w) => w.planned)));
  assert.equal(r.amounts.spent, total(WORKS.map((w) => w.spent)));
  assert.equal(SECTORS.reduce((n, s) => n + s.count, 0), WORKS.length);
});

test('every sector question is answered in code, with that sector\'s own count and plan', async () => {
  fakeSarvam();
  for (const [name, questions] of Object.entries(SECTOR_QUESTIONS)) {
    // The chat counts roads by work name, not focus area. The page says so under the chart.
    const works = name === 'Roads' ? WORKS.filter((w) => /\broad/i.test(w.title)) : WORKS.filter((w) => w.sector === name);
    for (const [language, question] of Object.entries(questions)) {
      const r = await ask(question, language);
      assert.equal(r.status, 'answered', `${name} ${language}`);
      assert.ok(r.reply.includes(rupees(total(works.map((w) => w.planned)))), `${name} ${language}: ${r.reply}`);
      if (r.amounts) assert.equal(r.amounts.spent, total(works.map((w) => w.spent)), `${name} ${language}`);
    }
  }
});

test('the road and street light suggestions need no AI call', async () => {
  fakeSarvam();
  for (const [language, questions] of Object.entries(SUGGESTIONS)) {
    for (const question of questions.slice(0, 2)) {
      assert.equal((await ask(question, language)).status, 'answered', question);
    }
  }
});

test('the How it works page tells the truth about each example', async () => {
  const replies = {
    rti: [pick({ recordIds: ['doc-rti-time'], issueType: 'other' }), 'The officer must reply within 30 days.'],
    bill: [pick({ recordIds: [], departmentCode: 'ENE', issueType: 'other' })],
  };
  const statuses = { road: 'answered', rti: 'answered', bill: 'no_evidence', bridge: 'no_evidence', vote: 'out_of_scope' };
  for (const journey of JOURNEYS) {
    const calls = fakeSarvam(...(replies[journey.id] ?? []));
    const r = await ask(journey.question);
    assert.equal(r.status, statuses[journey.id], journey.id);
    assert.equal(calls.length, journey.aiCalls, journey.id);
  }
});
