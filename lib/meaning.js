// Words that mean the same in Telugu, Hindi, English and Telugu typed in English letters
// (data/concepts.json). They let a question in one language find a document in another.
import { readFileSync } from 'node:fs';
import { latinWords, loose } from './router/lexicon.js';

const { words } = JSON.parse(readFileSync(new URL('../data/concepts.json', import.meta.url), 'utf8'));
const CONCEPTS = words.map(([en, te, hi, typed]) => ({
  en,
  local: new RegExp(`(?<![\\u0900-\\u097f\\u0c00-\\u0c7f])(?:${[te, hi].filter(Boolean).join('|')})`.normalize('NFC')),
  typed: typed.split('|').filter(Boolean).map((t) => latinWords(t).map(loose).join(' ')),
}));

// The English words for what a text says in Telugu, Hindi or typed Telugu. Empty for plain English.
export function inEnglish(text) {
  const local = text.normalize('NFC');
  const said = ` ${latinWords(text).map(loose).join(' ')} `;
  return CONCEPTS.filter((c) => c.local.test(local) || c.typed.some((t) => said.includes(` ${t} `))).map((c) => c.en).join(' ');
}
