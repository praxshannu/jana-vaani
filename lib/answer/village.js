// Village money and works, answered from the records by code with no AI call.
import * as C from '../constants.js';
import { allRecords } from '../records.js';
import { rtiLetter } from '../rti.js';
import { unnamedVillage } from '../safety.js';
import { districtOf } from '../router/area.js';
import { asksWorks, noRecordFor, otherVillage, saysOurVillage, sectorAnswer } from '../sectors.js';
import { contactLine, fixed, officeName, respond } from './respond.js';

// Sector questions, money questions and complaints about a known topic need no AI.
function quickReply(turn, quick) {
  const { language, phone, complaint, base } = turn;
  if (phone) {
    const office = C.OFFICES.panchayatSecretary;
    return respond({ ...base, status: 'answered', ...quick, reply: `${quick.total} ${contactLine(office, language)}`, office });
  }
  const office = complaint ? C.OFFICES.panchayatSecretary : null;
  const contact = office ? ` ${contactLine(office, language)}` : '';
  const help = complaint ? ` ${C.HELPLINE[language]}` : '';
  const letter = rtiLetter(quick.works, language);
  const offer = letter ? ` ${C.RTI_OFFER[language]}` : '';
  const reply = `${quick.reply}${contact}${help}${offer} ${C.FOLLOW_UP[language]}`;
  return respond({ ...base, status: 'answered', ...quick, reply, office, helpline: complaint, letter });
}

// Another village, or a thing no record mentions.
function noRecordReply(turn, otherPlace) {
  const { language, phone, complaint, base } = turn;
  const office = C.OFFICES.panchayatSecretary;
  const reply = (otherPlace ? C.OTHER_VILLAGE : C.NO_EVIDENCE)[language].replace('{office}', officeName(office, language));
  const help = complaint && !phone ? ` ${C.HELPLINE[language]}` : '';
  return respond({ ...base, status: 'no_evidence', reply: reply + help, office, helpline: complaint });
}

export function villageReply(turn) {
  turn.trace.panchayat = true; // these replies name a panchayat office
  const reply = fromRecords(turn);
  if (!reply) turn.trace.panchayat = false;
  return reply;
}

function fromRecords(turn) {
  const { clean, lastAsked, language, elsewhere, ownCase, connecting, settled } = turn;
  // A town's road or drain never gets our village's figures.
  if (settled.boundary && settled.code && settled.code !== 'PRR') return null;
  if (unnamedVillage(clean) && !otherVillage(clean) && !otherVillage(lastAsked)) return fixed(turn, C.WHICH_VILLAGE);
  // "MGNREGA in Guntur" is about the district, not about our village.
  const quick = elsewhere || ownCase || connecting || (districtOf(clean) && !saysOurVillage(clean)) ? null : sectorAnswer(clean, language, allRecords);
  if (quick) return quickReply(turn, quick);
  // "Vadlamudi" alone, said after a question about works, is still a question about works.
  const namedNow = otherVillage(clean) && clean.split(/\s+/).length <= 3 && asksWorks(lastAsked);
  const missing = elsewhere && (asksWorks(clean) || namedNow);
  return missing || noRecordFor(clean, allRecords) ? noRecordReply(turn, missing) : null;
}
