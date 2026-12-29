// Every department's questions from big_complex.md, and citizens' own wording in four languages.
// The fake AI names the department and finds no document, so this checks what code does with it.
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ask from '../api/ask.js';
import { fakeSarvam, pick, post } from './helpers.js';

const cases = (name) => JSON.parse(readFileSync(new URL(`./cases/${name}.json`, import.meta.url), 'utf8'));
const send = async (question, language, ...replies) => {
  const calls = fakeSarvam(...replies);
  return { ...(await (await post(ask, { question, language })).json()), calls };
};

// "This year" and "last year" must mean the same on every day the tests run.
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-30T06:00:00Z') });

test('big_complex.md: all four questions of all 35 departments reach their department', async () => {
  const all = cases('complex');
  assert.equal(new Set(all.map((c) => c.code)).size, 35);
  assert.equal(all.length, 140);
  const wrong = [];
  for (const { code, query } of all) {
    const r = await send(query, 'en', pick({ recordIds: [], issueType: 'other', departmentCode: code }));
    const d = r.decision;
    if ((d.departmentCode ?? d.intent.department) !== code) wrong.push(`${code} -> ${d.departmentCode}: ${query}`);
    assert.ok(d.intent.goal && d.nextAction !== undefined && Array.isArray(d.uncertainty), query);
    assert.doesNotMatch(r.reply, /District Panchayat Officer/, 'no catch-all office');
    if (d.mode === 'route') assert.ok(d.nextSteps.length, `${query}: a route has a next step`);
    if (!d.evidence.length) assert.deepEqual((r.reply.match(/\d+/g) ?? []).filter((n) => n !== '1100'), [], query);
  }
  assert.deepEqual(wrong, []);
});

test("citizens' own wording: money, words, schemes, audits and corrections, with no AI call", async () => {
  const wrong = [];
  for (const { language, query, department, mode } of cases('reports')) {
    const r = await send(query, language);
    const got = r.decision?.intent.department ?? r.decision?.departmentCode ?? null;
    if (r.calls.length || r.decision?.mode !== mode || (department && got !== department)) wrong.push(`${query}: ${r.decision?.mode} ${got}`);
  }
  assert.deepEqual(wrong, []);
});

test('every reply with a figure from a report shows the page it is on', async () => {
  for (const { language, query } of cases('reports')) {
    const { reply, decision, sources } = await send(query, language);
    if (!decision?.figures.length) continue;
    for (const f of decision.figures) assert.ok(f.url.includes('#page=') && f.stageLabel && f.year, query);
    assert.ok(sources.length && /₹/.test(reply), query);
  }
});
