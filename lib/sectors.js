// Sector and money questions are answered from the records by code, with no AI call.
// Anything this file does not clearly match goes to the AI.
import { rupees } from './text.js';
import { words } from './words.js';
import { HOME_NAME, isVillage, notVillage } from './village/places.js';
import { fill, NOTES, PHRASES, STATUS } from './village/phrases.js';
import { EVERYTHING, THINGS, TOPICS } from './village/topics.js';

export { words };
export { HOME, HOME_NAME, isVillage, notVillage, otherVillage, saysOurVillage } from './village/places.js';

// Complaints, rules, contacts, personal papers, politics, news and things we hold no record of.
const LEAVE_TO_AI = words(
  'rti|fees?\\b|cards?\\b|pension|vote|election|party|mla\\b|sarpanch|corrupt|bridge|vantena|news|updates?\\b|kotha|' +
    'contact|complain|whom|who\\b|officer|why\\b|how (?:to|do|can|long)|apply|eligib|rules?\\b|right to|' +
    'not (?:done|complete|finished|working)|incomplete|stopped|broken|damaged|bad\\b|poor\\b|what (?:should|to do)|' +
    'ayipoledu|avvaledu|kaledu|che(?:ya|yya)li|evari|firyadu|enduku|paadai|' +
    'kab\\b|kyon|kaise|shikayat',
  'సమాచార హక్కు|ఫీజు|కార్డ|పెన్షన్|ఓటు|ఎన్నిక|పార్టీ|అవినీతి|వంతెన|బ్రిడ్జ్|వార్త|అప్డేట్|కొత్త అప్|' +
    'అవ్వలేదు|కాలేదు|ఆగి|పాడై|చేయాలి|చెయ్యాలి|ఎవరి|ఫిర్యాదు|సంప్రదిం|దరఖాస్తు|ఎలా|ఎందుకు|అధికారి|' +
    'सूचना का अधिकार|शुल्क|फीस|कार्ड|पेंशन|वोट|चुनाव|पार्टी|भ्रष्ट|पुल|ख़बर|खबर|समाचार|अपडेट|' +
    'नहीं हुआ|नहीं हुई|अधूर|खराब|ख़राब|टूट|क्या करें|किससे|किसे|किसको|शिकायत|संपर्क|आवेदन|कैसे|क्यों|अधिकारी',
);

// Roads, street lights and ponds are village works even when the village is not named.
const aboutVillage = (topic, question) => !notVillage(question) && (topic.isWork || isVillage(question));

// Something is wrong, or the citizen asks whom to go to. The office is offered for these.
const COMPLAINT = words(
  'contact|complain|whom\\b|not (?:done|complete|finished|working)|incomplete|stopped|broken|damaged|bad\\b|poor\\b|' +
    'what (?:should|to do)|ayipoledu|avvaledu|kaledu|che(?:ya|yya)li|firyadu|paadai|shikayat',
  'అవ్వలేదు|కాలేదు|ఆగి|పాడై|చేయాలి|చెయ్యాలి|ఫిర్యాదు|సంప్రదిం|' +
    'नहीं हुआ|नहीं हुई|अधूर|खराब|ख़राब|टूट|क्या करें|किससे|शिकायत|संपर्क',
);
export const isComplaint = (question) => COMPLAINT.test(question.normalize('NFC'));

const MONEY = words(
  'money|spen[dt]|cost|budget|funds?\\b|amount|rupees?|sanction|planned|how much|kharch|entha\\b|enta\\b|dabbu|nidhu|paisa|paise|kitn',
  'ఖర్చు|ఎంత|డబ్బు|నిధు|రూపాయ|మంజూరు|బడ్జెట్|ఫండ్|खर्च|कितन|पैस|बजट|राशि|रुपय',
);
const WORKS = words(
  'works?\\b|projects?|activit|status|panulu|kaam\\b',
  'పని|పనులు|వర్క్|స్థితి|काम|कार्य|स्थिति',
);
const TOTAL = words('total|altogether|overall|all (?:the )?(?:works|money)|mott?h?am', 'మొత్తం|కुల|कुल');

const POLITICS = words('vote|election|party', 'ఓటు|ఎన్నిక|वोट|चुनाव');

const PAPERWORK = words('rti|fees?\\b|right to', 'సమాచార హక్కు|ఫీజు|सूचना का अधिकार|शुल्क|फीस');

// True when the question asks about works or public money, so it needs the village's records.
export function asksWorks(question) {
  const q = question.normalize('NFC');
  if (notVillage(q) || PAPERWORK.test(q) || POLITICS.test(q)) return false;
  return MONEY.test(q) || WORKS.test(q) || TOPICS.some((t) => t.match.test(q));
}

// True when the question is about something that no record title mentions.
export function noRecordFor(question, records) {
  const q = question.normalize('NFC');
  if (POLITICS.test(q)) return false;
  if (notVillage(q) || !isVillage(q)) return false;
  return THINGS.some(([asked, title]) => asked.test(q) && !records.some((r) => title.test(r.title.en)));
}

// The topic the question is clearly about, or null to let the AI decide.
export function matchTopic(question) {
  const q = question.normalize('NFC');
  if (LEAVE_TO_AI.test(q)) return null;
  const asks = MONEY.test(q) || WORKS.test(q) || q.trim().split(/\s+/).length <= 3;
  const topic = TOPICS.find((t) => t.match.test(q));
  if (topic) return asks && aboutVillage(topic, q) ? topic : null;
  return TOTAL.test(q) && (MONEY.test(q) || WORKS.test(q)) && aboutVillage(EVERYTHING, q) ? EVERYTHING : null;
}

const note = (language, key, k, n) => NOTES[language][key] + (k < n ? fill(NOTES[language].some, { k, n }) : '') + NOTES[language].stop;

// Which approvals the plan file marks "not done".
export function approvalNote(works, language) {
  const n = works.length;
  const t = works.filter((r) => /Technical approval: not done/.test(r.text)).length;
  const a = works.filter((r) => /Administrative approval: not done/.test(r.text)).length;
  if (t === n && a === n && n) return note(language, 'both', n, n);
  return [t && note(language, 'technical', t, n), a && note(language, 'administrative', a, n)].filter(Boolean).join(' ');
}

export function spendingNote(works, language) {
  const k = works.filter((r) => r.spent === null).length;
  return k ? note(language, 'spending', k, works.length) : '';
}

const sum = (records, key) => {
  const known = records.map((r) => r[key]).filter(Number.isFinite);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

// A complaint that names a topic: that topic, unless it is about something else we leave alone.
function complaintTopic(question) {
  const q = question.normalize('NFC');
  if (!isComplaint(q) || POLITICS.test(q)) return null;
  const topic = TOPICS.find((t) => t.match.test(q));
  return topic && aboutVillage(topic, q) ? topic : null;
}

// { reply, total, amounts, sources, works } for a sector question, a money question or a complaint, or null.
export function sectorAnswer(question, language, records) {
  const topic = complaintTopic(question) ?? matchTopic(question);
  const works = topic ? records.filter((r) => r.type === 'work' && topic.has(r)) : [];
  if (!works.length) return null;

  const P = PHRASES[language];
  const planned = sum(works, 'planned');
  const spent = sum(works, 'spent');
  const recorded = works.filter((r) => Number.isFinite(r.spent)).length;
  const biggest = works.reduce((best, r) => ((r.planned ?? 0) > (best.planned ?? 0) ? r : best));

  const money = [
    planned === null ? P.noPlanned : fill(P.planned, { p: rupees(planned) }),
    spent === null
      ? P.noSpent
      : fill(P.spent, { s: rupees(spent) }) + (recorded < works.length ? fill(P.onlyFor, { k: recorded }) : ''),
  ].join(', ');
  const sample = works.some((r) => r.source.isDemo) ? P.sample : '';
  const second = fill(biggest.planned ? P.biggest : P.first, {
    title: (language === 'te' && biggest.title.te) || biggest.title.en,
    a: biggest.planned ? rupees(biggest.planned) : '',
    status: STATUS[language][biggest.status],
  });

  // One entry for the whole report, not one per activity.
  const { source } = biggest;
  const stop = language === 'hi' ? '।' : '.';
  const total = `${HOME_NAME[language]}, ${topic.name[language]}${sample}: ${P.count(works.length)}, ${money}${stop}`;
  return {
    total,
    reply: [`${total} ${second}`, approvalNote(works, language)].filter(Boolean).join(' '),
    amounts: planned !== null && spent !== null ? { planned, spent, balance: planned - spent } : null,
    works,
    sources: [{ ...source, title: source.title.replace(/, activity \d+$/, ''), isDemo: works.some((r) => r.source.isDemo) }],
  };
}
