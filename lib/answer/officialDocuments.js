// Answers from the text of official documents, accepted only with a real quote and checked numbers.
import * as C from '../constants.js';
import { feeOrders, findPassages, passageWith } from '../documents.js';
import { inEnglish } from '../meaning.js';
import { mostlyAbout } from '../router/settle.js';
import { nearestPassages } from '../vectors.js';
import { chat } from '../sarvam.js';
import { numbersMatch, parseJson, withoutQuestions, wordNumbers } from '../text.js';
import { conflictWith } from './conflict.js';

const DOCUMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['answered', 'quote', 'reply'],
  properties: { answered: { type: 'boolean' }, quote: { type: 'string' }, reply: { type: 'string' } },
};

// { reply, passage, quote, conflict } from the official documents, or null when they do not answer.
export async function fromDocuments(question, searchWords, language, { district = null, boundary = null, code = null, also = [] } = {}) {
  // The AI's words first, then the citizen's own, with the English for any Telugu or Hindi.
  const both = [
    ...findPassages(searchWords, { limit: 6, district }),
    ...findPassages(question, { limit: 4, district }),
    ...findPassages(inEnglish(question), { limit: 3, district }),
  ];
  const once = (list) => [...new Map(list.map((p) => [`${p.doc.id} ${p.page} ${p.text}`, p])).values()];
  // Passages close in meaning keep 3 of the 8 places. There are none until the vectors are made.
  // Once the words settle the office, another office's paper cannot answer: a wrong date on a school
  // certificate is not an Aadhaar correction.
  const theirs = (p) => !code || [code, ...also].includes(p.doc.department);
  const fits = (p) => theirs(p) && mostlyAbout(boundary, `${p.doc.title}\n${p.text}`);
  const near = (await nearestPassages(question, 3)).filter(fits);
  const passages = once([...once(both).filter(fits).slice(0, 8 - near.length), ...near, ...both.filter(fits)]).slice(0, 8);
  const orders = feeOrders(searchWords).filter(fits);
  return (orders.length && (await fromPassages(question, orders, language))) || (passages.length ? fromPassages(question, passages, language) : null);
}

// The quote must be in a passage we sent and every number in the reply must be in that same passage.
export async function fromPassages(question, passages, language) {
  const system = C.DOCUMENT_PROMPT.replace('{LANGUAGE}', C.LANGUAGES[language].name);
  const list = passages.map((p) => ({ document: p.doc.title, page: p.page, publishedOn: p.doc.publishedOn, text: p.text }));
  let user = `PASSAGES:\n${JSON.stringify(list)}\n\nQUESTION:\n${question}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    // A failed call is an error, not "no record", so it is left to fail.
    const text = await chat(system, user, DOCUMENT_SCHEMA);
    let said;
    try {
      said = parseJson(text);
    } catch {
      continue;
    }
    if (!said.answered) return null;
    const passage = passageWith(said.quote, passages);
    const reply = withoutQuestions(String(said.reply ?? ''));
    if (passage && reply && numbersMatch(reply, [passage.text, passage.doc.title, passage.doc.publishedOn, ...wordNumbers(passage.text)])) {
      return { reply, passage, quote: said.quote, conflict: conflictWith({ passage, quote: said.quote }, passages) };
    }
    user += `\n\nYour last answer was refused. ${passage ? 'reply had a number that is not in the passage you quoted.' : 'quote must be a whole line of at least 4 words, copied exactly from one passage.'}`;
  }
  return null;
}

// An undated document, or one older than a year, may no longer hold.
export function ageNote({ publishedOn }, language) {
  if (!publishedOn) return C.CHECK_FIRST[language];
  const old = Date.now() - Date.parse(publishedOn) > 365 * 86_400_000;
  return old && C.OLD_DOCUMENT[language].replace('{year}', publishedOn.slice(0, 4));
}
