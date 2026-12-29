// The API response (PRD section 6) and the share text, built by code and never by the AI.
import * as C from '../constants.js';
import { HELPLINE_PHONE } from '../departments.js';
import { lastUpdated } from '../records.js';

export const officeName = (office, language) => office[language === 'tenglish' ? 'en' : language];
const carryOf = (office, language) => office.carryIn?.[language] ?? office.carry;

function shareText(question, office, source, language, helpline, letter) {
  const L = C.LABELS[language];
  const lines = [
    'JANA VAANI',
    `${L.question}: ${question}`,
    office && `${L.contact}: ${officeName(office, language)}`,
    office && `${L.carry}: ${carryOf(office, language).join(', ')}`,
    helpline && `${L.complaints}: ${HELPLINE_PHONE}`,
    source && `${L.source}: ${source.isDemo ? 'DEMO DATA' : source.url}`,
    L.notice,
  ].filter(Boolean).join('\n');
  return letter ? `${lines}\n\n${letter}` : lines;
}

// A phone caller has no screen, so there is no share text to hand them.
export function respond({ status, reply, amounts = null, sources = [], office = null, question, language, phone, helpline = false, letter = null }) {
  return {
    status,
    reply,
    amounts,
    sources,
    office: office && { name: officeName(office, language), phone: office.phone, carry: carryOf(office, language) },
    shareText: !phone && (office || letter) ? shareText(question, office, sources[0], language, helpline, letter) : null,
    lastUpdated,
  };
}

// The one thing a phone caller is told to do next.
export const contactLine = (office, language) => C.CONTACT[language].replace('{office}', officeName(office, language));

// Sentences that ask the citizen for one missing detail.
const ASKS = new Map([[C.WHICH_VILLAGE, 'village'], [C.FOLLOW_UP, 'matter'], [C.CONNECT_ABOUT, 'matter']]);
const KIND = new Map([[C.DANGER, 'emergency'], [C.STOP_SHARING, 'privacy'], [C.SICK_ANIMAL, 'sickAnimal'], [C.OUT_OF_SCOPE, 'outOfScope'], [C.GREETING, 'greeting']]);

// A fixed sentence, with nothing from the records.
export function fixed(turn, sentence, status = 'answered') {
  if (ASKS.has(sentence)) turn.trace.clarify = ASKS.get(sentence);
  else turn.trace.fixed = KIND.get(sentence) ?? 'fixed';
  return respond({ ...turn.base, status, reply: sentence[turn.language] });
}
