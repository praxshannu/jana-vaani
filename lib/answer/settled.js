// When the words of the message settle the office, or one missing detail would change it, code
// answers without the AI: it asks that one question, or routes. Anything about rules, fees or money
// goes on to the documents, with the office already known.
import * as C from '../constants.js';
import { departmentOffice } from '../departments.js';
import { isComplaint, saysOurVillage } from '../sectors.js';
import { words } from '../words.js';
import { contactLine, officeName, respond } from './respond.js';

// Rules, papers, fees, dates and sources: something a document may answer.
const TO_KNOW = words(
  'documents?\\b|papers?\\b|proof|fees?\\b|charges?\\b|cost|eligib|criteria|rules?\\b|guideline|procedure|process|steps?\\b|how (?:to|do i|can i) (?:apply|get|register)|apply|application|scheme|amount|last date|sources?\\b|statistic|information (?:on|about)|' +
    'patralu|arhata|darakhastu|ela apply|kaise milega|kagaz|patrata',
  'పత్రాల|డాక్యుమెంట్|ఫీజు|అర్హత|నియమ|దరఖాస్తు|పథక|ఎలా పొంద|दस्तावेज|दस्तावेज़|कागज|शुल्क|फीस|पात्रता|नियम|आवेदन|योजना|कैसे मिल',
);
export const wantsToKnow = (q) => TO_KNOW.test(q.normalize('NFC'));

const names = (codes, language) => codes.map((code) => officeName(departmentOffice(code), language)).join(', ');
const saidBefore = (turn, sentence) => turn.past.some((h) => h.role === 'assistant' && h.text.includes(sentence));

export function settledReply(turn) {
  const { settled, language, phone, past, clean, trace, base } = turn;
  if (turn.connecting) return null;

  if (settled.ask) {
    const question = settled.ask[language];
    if (!saidBefore(turn, question)) {
      trace.clarify = settled.boundary;
      return respond({ ...base, status: 'answered', reply: question });
    }
    // Asked once and still open: name the offices instead of asking again.
    const [first, ...rest] = settled.both;
    Object.assign(trace, { code: first, secondary: rest, reason: 'unclearTwice' });
    const office = departmentOffice(first);
    const reply = [C.EITHER[language].replace('{departments}', names(settled.both, language)), !phone && C.HELPLINE[language]].filter(Boolean).join(' ');
    return respond({ ...base, status: 'no_evidence', reply, office, helpline: true });
  }

  if (!settled.code || wantsToKnow(settled.about)) return null;
  // Our own village has records, so its works keep their answer with figures.
  const ours = settled.area === 'rural' && !settled.followUp && (saysOurVillage(clean) || isComplaint(clean));
  const civic = settled.boundary === 'civic';
  if (!(civic || settled.followUp) || (civic && ours)) return null;

  // In a village it is one person's desk. Elsewhere we know the department only.
  const office = civic && settled.code === 'PRR' ? C.OFFICES.panchayatSecretary : departmentOffice(settled.code);
  const why = civic && settled.code !== 'TRB' && C.BECAUSE[settled.area]?.[language];
  const changed = settled.changedFrom && past.some((h) => h.role === 'assistant') && C.CHANGED[language];
  Object.assign(trace, { code: settled.code, reason: settled.boundary, changedFrom: settled.changedFrom });
  const reply = [changed, why, contactLine(office, language), !phone && C.HELPLINE[language]].filter(Boolean).join(' ');
  return respond({ ...base, question: settled.about, status: 'no_evidence', reply, office, helpline: true });
}
