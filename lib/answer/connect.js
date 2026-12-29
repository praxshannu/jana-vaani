// "Connect me to someone." Nothing is sent or transferred: the citizen gets the office and a message.
import * as C from '../constants.js';
import { departmentOffice } from '../departments.js';
import { NO_NATIONAL_RECORD } from '../national.js';
import { allRecords } from '../records.js';
import { rtiLetter, rtiRequest } from '../rti.js';
import { isOwnCase } from '../safety.js';
import { otherVillage, sectorAnswer } from '../sectors.js';
import { pickOffice } from './office.js';
import { fixed, officeName, respond } from './respond.js';

const GENERAL = ['RTG', 'GAD', 'GWS']; // what the AI picks when no subject was named

// Asking an office for its records makes sense only when we just said we have none.
const hadNoRecord = (past, language) => {
  const said = past.findLast((h) => h.role === 'assistant')?.text ?? '';
  return [C.ROUTED, C.NO_EVIDENCE, NO_NATIONAL_RECORD].some((s) => said.includes(s[language].split('. ')[0].split('{')[0]));
};
const ROUTED_TO = (language) => C.ROUTED[language].match(/[^.।]*\{department\}[.।]/)[0];
// The department named in the reply before this one, so "connect me" keeps to it.
const namedBefore = (past, language) => {
  const said = past.findLast((h) => h.role === 'assistant')?.text ?? '';
  return C.DEPARTMENT_CODES.map(departmentOffice).find((d) =>
    [C.GO_TO, C.CONTACT].some((line) => said.includes(line[language].replace('{office}', officeName(d, language)))) ||
    said.includes(ROUTED_TO(language).replace('{department}', d.short[language])));
};
const withLetter = (turn, about) => !isOwnCase(about) && hadNoRecord(turn.past, turn.language);

function connect(turn, office, about, letter) {
  const { language, phone, base } = turn;
  turn.trace.code = C.DEPARTMENT_CODES.find((code) => departmentOffice(code).en === office.en) ?? 'PRR';
  turn.trace.reason = 'connect';
  return respond({
    ...base,
    question: about,
    status: 'answered',
    reply: (phone ? C.CONNECT_PHONE : C.CONNECT)[language].replace('{office}', officeName(office, language)),
    office,
    letter: phone ? null : letter ?? rtiRequest(about, officeName(office, language), language),
  });
}

// "Connect me" is about the question before it. Answered by code when that question settles the office.
export function connectFromBefore(turn) {
  const { lastAsked, connecting, language, past } = turn;
  if (!connecting) return null;
  const before = lastAsked && !otherVillage(lastAsked) ? sectorAnswer(lastAsked, language, allRecords) : null;
  if (before) return connect(turn, C.OFFICES.panchayatSecretary, lastAsked, rtiLetter(before.works, language));
  const same = lastAsked && namedBefore(past, language);
  return same ? connect(turn, same, lastAsked, withLetter(turn, lastAsked) ? null : '') : null;
}

// Otherwise the AI's reading of the matter picks the office.
export function connectFromSelection(turn, s) {
  const { lastAsked, clean } = turn;
  const about = lastAsked || clean;
  const named = departmentOffice(s.departmentCode);
  // With nothing asked before and no subject in the message, there is no office to name.
  if (!lastAsked && (!named || GENERAL.includes(s.departmentCode))) return fixed(turn, C.CONNECT_ABOUT);
  return connect(turn, named ?? pickOffice(s.issueType, []), about, lastAsked && withLetter(turn, about) ? null : '');
}
