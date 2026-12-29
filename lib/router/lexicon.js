// Which department a message sounds like, from the words in data/routing.json. Plain code: it copes
// with Telugu, Hindi, English, Telugu in English letters and spelling slips. A match is a hint for
// where to send someone. It is never evidence and never shown as a fact.
import { readFileSync } from 'node:fs';

export const ROUTING = JSON.parse(readFileSync(new URL('../../data/routing.json', import.meta.url), 'utf8'));

// One spelling for the many ways Telugu and Hindi words are typed: "neellu", "nillu" and "neelu".
const SOUNDS = [[/aa+/g, 'a'], [/ee+/g, 'i'], [/oo+/g, 'u'], [/([bcdgjkpt])h/g, '$1'], [/sh/g, 's'], [/w/g, 'v'], [/z/g, 's'], [/(.)\1+/g, '$1']];
export const loose = (word) => SOUNDS.reduce((w, [from, to]) => w.replace(from, to), word.toLowerCase());
export const latinWords = (text) => (text.toLowerCase().match(/[a-z]+|\d+/g) ?? []);

// One wrong, missing, extra or swapped letter.
export function oneSlip(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)) return true;
  return a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

// "hospitalki", "certificatelu": a Telugu ending on a word written in English letters.
const ENDINGS = /^(?:lo|loni|ki|ku|ni|nu|lu|la|s|es|di|du|ga|to|tho|ke|ka|kosam|gurinchi)$/;
const sameWord = (said, wanted) =>
  said === wanted || (wanted.length >= 4 && said.startsWith(wanted) && ENDINGS.test(said.slice(wanted.length)));
const nearly = (said, wanted) => wanted.length >= 6 && said.length >= 5 && said[0] === wanted[0] && oneSlip(said, wanted);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Telugu and Hindi words take endings, so only the start of the word has to match.
const localPattern = (term) => new RegExp(`(?<![\\u0900-\\u097f\\u0c00-\\u0c7f])${escape(term.normalize('NFC'))}`);

const list = (text = '') => text.split(',').map((t) => t.trim()).filter(Boolean);
const weigh = (term, words) => (term.startsWith('~') ? 0.5 : words === 1 ? 1 : words * 1.1);

const TERMS = Object.entries(ROUTING.departments).flatMap(([code, by]) => [
  ...list(by.en).map((term) => {
    const said = term.replace(/^~/, '');
    const words = latinWords(said).map(loose);
    return { code, term: said, words, weight: weigh(term, words.length) };
  }),
  ...[...list(by.te), ...list(by.hi)].map((term) => ({ code, term, pattern: localPattern(term), weight: weigh(term, term.split(' ').length) })),
]);

// 1 for the words as listed, 0.7 for a spelling slip, 0 when they are not there.
function found({ words, pattern }, said, text) {
  if (pattern) return pattern.test(text) ? 1 : 0;
  let best = 0;
  for (let at = 0; at + words.length <= said.length; at++) {
    let fit = 1;
    for (const [i, wanted] of words.entries()) {
      if (sameWord(said[at + i], wanted)) continue;
      if (!nearly(said[at + i], wanted)) {
        fit = 0;
        break;
      }
      fit = 0.7;
    }
    best = Math.max(best, fit);
  }
  return best;
}

const matches = (message) => {
  const text = message.normalize('NFC');
  const said = latinWords(text).map(loose);
  return TERMS.map((t) => ({ ...t, fit: found(t, said, text) })).filter((t) => t.fit);
};

// [{ code, score, terms }], best first. A phrase counts once: "ration card" and not "ration" again.
export function rankDepartments(message) {
  const byCode = new Map();
  for (const m of matches(message)) byCode.set(m.code, [...(byCode.get(m.code) ?? []), m]);
  return [...byCode]
    .map(([code, all]) => {
      const kept = all.filter((m) => !all.some((o) => o !== m && o.term.length > m.term.length && o.term.includes(m.term)));
      return { code, score: Number(kept.reduce((n, m) => n + m.weight * m.fit, 0).toFixed(2)), terms: kept.map((m) => m.term) };
    })
    .sort((a, b) => b.score - a.score);
}

// Subjects of a document, for its record in the knowledge base.
export const topicsOf = (text) =>
  [...new Set(matches(text).filter((m) => m.words && m.fit === 1 && m.weight >= 1).sort((a, b) => b.weight - a.weight).map((m) => m.term))].slice(0, 8);

/** @type {[string, RegExp][]} */
const SCHEMES = Object.entries(ROUTING.schemes).map(([name, pattern]) => [name, new RegExp(pattern, 'i')]);
export const schemeOf = (text) => SCHEMES.find(([, p]) => p.test(text))?.[0] ?? null;
export const schemesIn = (text) => SCHEMES.filter(([, p]) => p.test(text)).map(([name]) => name);

// True when a text uses the old name of a scheme that has since been renamed or ended.
const FORMER = new RegExp(ROUTING.formerSchemes, 'i');
export const usesFormerScheme = (text) => FORMER.test(text);
