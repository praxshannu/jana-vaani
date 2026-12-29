// Finds passages in the official documents the updater saved (data/documents.json).
// Plain word matching in code, helped by a table of words with the same meaning: no AI, no network.
// The AI only turns the question into English words.
import { existsSync, readFileSync } from 'node:fs';
import { inEnglish } from './meaning.js';
import { familyOf, periodOf } from './reports/family.js';
import { oneSlip, usesFormerScheme } from './router/lexicon.js';

const file = new URL('../data/documents.json', import.meta.url);
// Papers saved before the collector noted what sort they are get it from their title.
export const allDocuments = (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []).map((d) => ({ family: familyOf(d), period: periodOf(d), ...d }));

const reviewsFile = new URL('../data/reviews.json', import.meta.url);
export const allReviews = existsSync(reviewsFile) ? JSON.parse(readFileSync(reviewsFile, 'utf8')) : {};

// Why a document may not be used in an answer, or null when it may. A person's review counts only
// for the version they looked at.
export function heldBack(doc, { reviews = allReviews, today = new Date().toISOString().slice(0, 10) } = {}) {
  const review = reviews[doc.id];
  const looked = review && review.version === (doc.version ?? 1) ? review.decision : null;
  if (looked === 'rejected') return 'rejected';
  if (doc.goneOn) return 'gone';
  if (doc.endsOn && doc.endsOn < today) return 'ended';
  if (doc.review?.blocking && looked !== 'approved') return doc.review.reason;
  return null;
}

const PASSAGE = 900; // letters
const STOP = new Set(
  ('a an and any are as at be been by can do does for from get give has have how i if in is it its me much my of on or our shall should that the their ' +
    'there this to was were what when where which who whom will with would you your please tell about need want andhra pradesh ap india government department').split(' '),
);
// "registration", "registered" and "registering" meet in the middle; so do "fee" and "fees", "society" and "societies".
const singular = (w) => w.replace(/ies$/, 'y').replace(/(?<=[^s])s$/, '');
const cut = (w) => w.replace(/(?:ation|ating|ated|ing|er|ed|e)$/, (end) => (w.length - end.length >= 3 ? '' : end));
const stem = (w) => cut(singular(w));
const LOCAL = /[\u0900-\u097f]|[\u0c00-\u0c7f]/;
// Telugu and Hindi words take long endings, so their first letters stand for the word.
const root = (w) => (LOCAL.test(w) ? w.slice(0, 6) : stem(w));
export const terms = (text) =>
  (text.normalize('NFC').toLowerCase().match(/[a-z]+|\d+|[\u0900-\u097f]+|[\u0c00-\u0c7f]+/g) ?? []).filter((w) => w.length > 1 && !STOP.has(w)).map(root);

// Pieces of a page that end at a line end and overlap by two lines, so an answer is not cut in half.
function split(text) {
  const lines = text.split('\n').flatMap((line) => line.match(/.{1,600}(?:\s|$)|.{1,600}/g) ?? []);
  const out = [];
  let from = 0;
  while (from < lines.length) {
    let to = from;
    let size = 0;
    while (to < lines.length && (size === 0 || size + lines[to].length <= PASSAGE)) size += lines[to++].length + 1;
    out.push(lines.slice(from, to).join('\n').trim());
    if (to >= lines.length) break;
    from = Math.max(from + 1, to - 2);
  }
  return out.filter(Boolean);
}

export function buildIndex(documents) {
  const passages = documents.flatMap((doc) => {
    const title = terms(doc.title);
    return doc.pages.flatMap(({ page, text }) =>
      // A passage about a scheme that was renamed since is out of date, whatever the rest says.
      split(text).filter((part) => doc.kb !== 'ap' || !usesFormerScheme(part)).map((part) => {
        const counts = new Map();
        // A Telugu or Hindi passage is also found by the English words for what it says.
        const meaning = LOCAL.test(part) ? terms(inEnglish(part)) : [];
        for (const t of [...terms(part), ...meaning, ...title]) counts.set(t, (counts.get(t) ?? 0) + 1);
        return { doc, page, text: part, title: new Set(title), counts, length: [...counts.values()].reduce((a, b) => a + b, 0) };
      }),
    );
  });
  const seenIn = new Map();
  for (const p of passages) for (const t of p.counts.keys()) seenIn.set(t, (seenIn.get(t) ?? 0) + 1);
  return { passages, seenIn, average: passages.reduce((n, p) => n + p.length, 0) / (passages.length || 1) };
}

let built;
export const defaultIndex = () => (built ??= buildIndex(allDocuments.filter((doc) => !heldBack(doc))));

// "recidence" is not in any document, "residence" is.
function spelled(term, seenIn) {
  if (seenIn.has(term) || term.length < 6 || /\d/.test(term) || LOCAL.test(term)) return term;
  for (const [known, times] of seenIn) if (times > 1 && known.length >= 5 && known[0] === term[0] && oneSlip(term, known)) return known;
  return term;
}

// Words that must be there as they are: a G.O. number, or anything in quotes.
const squeeze = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const EXACT = /"([^"]{4,})"|\b(g\.? ?o\.? ?(?:ms|rt)?\.? ?no\.? ?\d+)/gi;
const exactIn = (query) => [...query.matchAll(EXACT)].map((m) => squeeze(m[1] ?? m[2]));

// Each district site repeats the same service pages. One is enough, from the asker's own if we know it.
const sameService = (doc) => (/ district$/.test(doc.jurisdiction ?? '') ? doc.title.toLowerCase().replace(/[^a-z]+|\b(?:apply|for|how|to)\b/g, '') : doc.id);

// A page of "requirements" answers "which papers do I need" without using those words.
const PAPERS = /document|paper|needed|required|enclos|proof/i;
const PAPER_WORDS = terms('requirements enclosures proof copies photograph');
const ASKED_PAPERS = new Set(terms('documents papers needed required list certificates'));

// The best passages (BM25), or none when too few of the asked words are in any passage.
export function findPassages(query, { index = defaultIndex(), limit = 8, district = null } = {}) {
  const { passages, seenIn, average } = index;
  // A Telugu or Hindi word that no document has says nothing about the match.
  const asked = [...new Set(terms(query).map((t) => spelled(t, seenIn)))].filter((t) => !LOCAL.test(t) || seenIn.has(t));
  if (!asked.length) return [];
  const exact = exactIn(query);
  const weight = (t) => Math.log(1 + (passages.length - (seenIn.get(t) ?? 0) + 0.5) / ((seenIn.get(t) ?? 0) + 0.5));
  const subject = PAPERS.test(query) ? asked.filter((t) => !ASKED_PAPERS.has(t)) : asked;
  const core = subject.length ? subject : asked;
  const total = core.reduce((n, t) => n + weight(t), 0);
  const wanted = PAPERS.test(query) ? [...new Set([...asked, ...PAPER_WORDS])] : asked;
  const perDocument = new Map();
  const firstOf = new Map();
  return passages
    .map((p) => {
      const found = core.filter((t) => p.counts.has(t));
      const score = wanted.filter((t) => p.counts.has(t)).reduce((n, t) => {
        const c = p.counts.get(t);
        // A word in the title says what the whole document is about, so it counts again.
        return n + (weight(t) * c * 2.2) / (c + 1.2 * (0.25 + (0.75 * p.length) / average)) + (p.title.has(t) ? weight(t) : 0);
      }, 0);
      const named = exact.length && exact.every((words) => squeeze(p.text).includes(words));
      const theirs = !district || !/ district$/.test(p.doc.jurisdiction ?? '') ? 1 : p.doc.jurisdiction === `${district} district` ? 1.2 : 0.9;
      return { ...p, score: (score + (named ? 20 : 0)) * theirs, share: named ? 1 : found.reduce((n, t) => n + weight(t), 0) / total };
    })
    .filter((p) => p.share >= 0.5)
    .sort((a, b) => b.score - a.score)
    .filter((p) => {
      const service = sameService(p.doc);
      if (!firstOf.has(service)) firstOf.set(service, p.doc.id);
      return firstOf.get(service) === p.doc.id;
    })
    // At most 3 from one document, so a long one cannot push out the short order with the fee in it.
    .filter((p) => {
      perDocument.set(p.doc.id, (perDocument.get(p.doc.id) ?? 0) + 1);
      return perDocument.get(p.doc.id) <= 3;
    })
    .slice(0, limit);
}

// For a fee, a government order beats a guide or FAQ, which may repeat an older amount. The passages
// from orders come first and alone, if they fit the question about as well as the best passage does.
const isFeeOrder = (doc) => /fee|charge/i.test(doc.title) && /G\.? ?O\.? ?(?:Ms|Rt)/i.test(doc.pages[0].text);
export function feeOrders(query) {
  if (!/\bfees?\b|charge|cost/i.test(query)) return [];
  // Guides repeat the asked words more often, so look well past the first few passages.
  const passages = findPassages(query, { limit: 60 });
  const best = Math.max(...passages.map((p) => p.share));
  return passages.filter((p) => isFeeOrder(p.doc) && p.share >= best * 0.75).slice(0, 5);
}

// Bullet marks are left out, as a copied list often loses them.
const letters = (s) => s.replace(/(^|\n)\s*[o\u2022\u25aa-]\s+/g, '$1').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

// The passage that really holds the quoted words, or undefined. This is what fixes the page number.
// A short quote like "Ans:- Rs.200/-" counts only when one page alone has it.
export function passageWith(quote, passages) {
  const wanted = letters(quote ?? '');
  if (wanted.length < 7) return undefined;
  const found = passages.filter((p) => letters(p.text).includes(wanted));
  const places = new Set(found.map((p) => `${p.doc.id} ${p.page}`));
  return wanted.length >= 12 || places.size === 1 ? found[0] : undefined;
}

// The page is part of the title and the link, so the website and the app need no new field.
export function sourceOf({ doc, page }) {
  return { title: `${doc.title} (page ${page})`, issuer: doc.issuer, url: `${doc.url}#page=${page}`, checkedOn: doc.checkedOn, isDemo: false };
}
