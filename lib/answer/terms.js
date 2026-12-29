// The meaning of a word from a report, in plain language with an example (data/terms.json). When the
// government's own Budget in Brief defines the word, that page is the source.
import { readFileSync } from 'node:fs';
import { allDocuments, heldBack } from '../documents.js';
import { latinWords, oneSlip } from '../router/lexicon.js';
import { subjectOf } from '../reports/money.js';
import { words } from '../words.js';
import { sayIn } from './citizenWords.js';

const { terms } = JSON.parse(readFileSync(new URL('../../data/terms.json', import.meta.url), 'utf8'));
const TERMS = terms.map((t) => ({ ...t, pattern: words(t.words.latin, t.words.local), senses: (t.senses ?? []).map((s) => ({ ...s, pattern: words(s.words.latin, s.words.local) })) }));

const ASKS_MEANING = words(
  "wh?at (?:do|does|did|is|are|was) (?:the |a |an )?(?:word |term |meaning)?|waht is|meaning|mean\\b|means\\b|define|definition|explain|ante\\b|ante enti|artham|ardham|matlab|kya (?:hai|hota)|what'?s",
  'అంటే|అర్థం|मतलब|अर्थ|क्या (?:है|होता|होती)|किसे कहते',
);
const SAYS_MEAN = words('mean\\b|means\\b|meaning|define|definition|artham|ardham|matlab|ante\\b', 'అంటే|అర్థం|मतलब|अर्थ|किसे कहते');
const COMPARES = words('difference|differ\\b|same\\b|versus|vs\\b|teda\\b|okatena|farak|antar\\b', 'తేడా|ఒకటేనా|ఒకటేనా|फ़?र्क|अंतर|एक ही');
// Words that carry no subject of their own. What is left over shows whether more was asked.
const FILLER = /\b(?:wh?at|waht|do|does|did|is|are|was|the|a|an|word|term|meaning|mean|means|of|in|by|define|definition|explain|please|tell|me|this|that|it|here|report|budget|government|audit|ante|enti|emiti|artham|ardham|matlab|kya|hai|ka|ki|hota|s)\b|అంటే|ఏమిటి|ఏంటి|అర్థం|చెప్పండి|मतलब|अर्थ|क्या|है|होता|होती|का|की|के|बताइए|किसे|कहते|हैं/gi;

// "fiscal defict" and "sanctoned" are the words we know, with one slip.
const repaired = (q) => {
  const known = [...new Set(TERMS.flatMap((t) => latinWords(t.name.en)).filter((w) => w.length >= 6))];
  return q.replace(/[a-z]{6,}/gi, (w) => (known.includes(w.toLowerCase()) ? w : known.find((k) => k[0] === w[0].toLowerCase() && oneSlip(w.toLowerCase(), k)) ?? w));
};

function definitionFor(term) {
  if (!term.official) return [];
  const pattern = new RegExp(term.official, 'i');
  const papers = allDocuments.filter((d) => d.family === 'budget' && !heldBack(d)).sort((a, b) => (b.period ?? '').localeCompare(a.period ?? ''));
  for (const doc of papers) {
    for (const p of doc.pages) {
      const at = p.text.search(pattern);
      if (at >= 0) return [{ passage: { doc, page: p.page, text: p.text }, quote: p.text.slice(at, at + 260).replace(/\s+/g, ' ') }];
    }
  }
  return [];
}

// { id, text, evidence } for a question about a word we explain, or null. With `among: 'audit'` it
// gives only the text for a word from audits that is in the message.
export function explainTerm(turn, { among = null } = {}) {
  const q = repaired(turn.clean.normalize('NFC'));
  const language = sayIn(turn.language);
  if (among === 'audit') {
    const term = TERMS.find((t) => ['utilisation'].includes(t.id) && t.pattern.test(q));
    return term ? term.meaning[language] : null;
  }
  if (!ASKS_MEANING.test(q) && !COMPARES.test(q)) return null;
  // The longest match: "revenue deficit", not "revenue expenditure".
  const matches = TERMS.flatMap((t) => { const m = q.match(t.pattern); return m ? [{ t, m }] : []; }).sort((a, b) => b.m[0].length - a.m[0].length);
  if (!matches.length || (!ASKS_MEANING.test(q) && matches.length < 2)) return null;
  const other = COMPARES.test(q) && matches.find((x) => x.t !== matches[0].t && !matches[0].m[0].includes(x.m[0]));
  if (other) {
    const pair = [matches[0], other].sort((a, b) => a.m.index - b.m.index).map((x) => x.t);
    return { id: pair.map((x) => x.id).join(', '), text: pair.map((x) => x.meaning[language]).join(' '), evidence: pair.flatMap(definitionFor) };
  }
  const { t, m } = matches[0];
  const rest = q.replace(m[0], ' ').replace(FILLER, ' ').match(/[\p{L}\p{M}]{2,}|\d{2,}/gu) ?? [];
  // "What does sanctioned mean in ..." is about the word. "What is the allocation for health" is not.
  if (rest.length > 1 && !SAYS_MEAN.test(q)) return null;
  if (rest.length && /\d/.test(rest.join(''))) return null;
  // "What is the health budget" asks for the figure, not for the word.
  if (rest.length && !t.senses.length && subjectOf(rest.join(' '))) return null;
  const sense = t.senses.find((s) => s.pattern.test(q.replace(m[0], ' ')));
  return { id: t.id, text: sense ? sense[language] : t.meaning[language], evidence: sense ? [] : definitionFor(t) };
}
