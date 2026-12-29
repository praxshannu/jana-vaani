// Measures the whole reply with the real AI: routing, needless questions, evidence and language.
// It spends Sarvam credits: up to 5 AI calls for each question, mostly 1 or 2.
//   node --env-file=.env.local scripts/evalLive.mjs        18 questions, about a minute
//   node --env-file=.env.local scripts/evalLive.mjs 35     one for each department, about two minutes
import { readFileSync } from 'node:fs';
import { answer } from '../lib/ask.js';

const many = Number(process.argv[2] ?? 18);
const all = JSON.parse(readFileSync(new URL('../test/cases/realistic2.json', import.meta.url), 'utf8'));
// One question from each department first, then the second ones.
const cases = [...all.filter((_, i) => i % 2 === 0), ...all.filter((_, i) => i % 2)].slice(0, many);
const EACH_MS = 3500; // stays under 60 AI calls a minute
const LETTERS = { te: /[\u0c00-\u0c7f]/, hi: /[\u0900-\u097f]/, en: /[a-z]/i, tenglish: /[\u0c00-\u0c7f]/ };

const rows = await Promise.all(cases.map(async ([code, language, question], i) => {
  await new Promise((done) => setTimeout(done, i * EACH_MS));
  try {
    const r = await answer({ question, language, history: [] });
    const { mode, departmentCode, secondary, evidence, confidence } = r.decision;
    return { code, question, mode, got: departmentCode, right: departmentCode === code || secondary.includes(code), evidence: evidence.length, confidence, language: LETTERS[language].test(r.reply), reply: r.reply };
  } catch (error) {
    return { code, question, mode: 'error', got: null, right: false, evidence: 0, language: false, reply: error.message };
  }
}));
for (const r of rows) console.log(`${r.right ? 'ok  ' : 'MISS'} | ${r.code} -> ${r.got} | ${r.mode} | evidence ${r.evidence} | ${r.confidence} | ${r.question}\n       ${r.reply}`);
const share = (f) => `${rows.filter(f).length} of ${rows.length}`;
console.log(`\nright department: ${share((r) => r.right)}\nasked first: ${share((r) => r.mode === 'clarify')}\nanswered with evidence: ${share((r) => r.evidence > 0)}\nright language: ${share((r) => r.language)}\nerrors: ${share((r) => r.mode === 'error')}`);
