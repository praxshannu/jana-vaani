// Measures routing on the test cases, by code alone. It uses no AI and no credits.
//   node scripts/evalRouting.mjs            the numbers
//   node scripts/evalRouting.mjs --misses   and each question that went wrong
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { departmentOf, settle } from '../lib/router/settle.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../test/cases/${name}.json`, import.meta.url), 'utf8'));

const plain = (name) => read(name).map(([code, language, query]) => ({ code, language, query }));

// What code decides for one message: a department, a question to ask, or nothing (left to the AI).
export function decide(query) {
  const s = settle(query);
  if (s.ask) return { ask: s.boundary, code: null };
  return { ask: null, code: s.code ?? departmentOf(query) };
}

export function score(cases) {
  const results = cases.map((c) => ({ ...c, got: decide(c.query) }));
  const right = results.filter((r) => r.got.code === r.code);
  return {
    total: results.length,
    right: right.length,
    asked: results.filter((r) => r.got.ask).length,
    wrong: results.filter((r) => r.got.code && r.got.code !== r.code).length,
    leftToAi: results.filter((r) => !r.got.code && !r.got.ask).length,
    misses: results.filter((r) => r.got.code !== r.code),
  };
}

export const SETS = {
  'big.md personas': () => read('personas'),
  'realistic questions, first set': () => plain('realistic'),
  'realistic questions, second set': () => plain('realistic2'),
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const [name, cases] of Object.entries(SETS)) {
    const s = score(cases());
    const share = (n) => `${n} (${((100 * n) / s.total).toFixed(0)}%)`;
    console.log(`${name}: ${s.total} | right ${share(s.right)} | wrong department ${share(s.wrong)} | asked needlessly ${share(s.asked)} | left to the AI ${share(s.leftToAi)}`);
    if (process.argv.includes('--misses')) for (const m of s.misses) console.log(`  ${m.code} -> ${m.got.code ?? (m.got.ask ? `asks ${m.got.ask}` : 'AI')} | ${m.query}`);
  }
}
