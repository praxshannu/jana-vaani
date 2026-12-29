// Answers from the text of official documents, accepted only with a real quote and checked numbers.
import * as C from '../constants.js';
import { feeOrders, findPassages, passageWith } from '../documents.js';
import { chat } from '../sarvam.js';
import { numbersMatch, parseJson, withoutQuestions, wordNumbers } from '../text.js';

const DOCUMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['answered', 'quote', 'reply'],
  properties: { answered: { type: 'boolean' }, quote: { type: 'string' }, reply: { type: 'string' } },
};

// { reply, passage } from the official documents, or null when they do not answer.
export async function fromDocuments(question, searchWords, language) {
  // The AI's words first, then the citizen's own when they are in English letters.
  const both = [...findPassages(searchWords, { limit: 6 }), ...findPassages(question, { limit: 4 })];
  const passages = [...new Map(both.map((p) => [`${p.doc.id} ${p.page} ${p.text}`, p])).values()].slice(0, 8);
  const orders = feeOrders(searchWords);
  return (orders.length && (await fromPassages(question, orders, language))) || (passages.length ? fromPassages(question, passages, language) : null);
}

// The quote must be in a passage we sent and every number in the reply must be in that same passage.
async function fromPassages(question, passages, language) {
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
    if (passage && reply && numbersMatch(reply, [passage.text, passage.doc.title, passage.doc.publishedOn, ...wordNumbers(passage.text)])) return { reply, passage };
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
