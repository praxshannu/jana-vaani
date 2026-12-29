// Everything code could not settle: the AI picks, code checks, and code words the next step.
import * as C from '../constants.js';
import { departmentOffice } from '../departments.js';
import { sourceOf } from '../documents.js';
import { isNational, nationalNoRecord } from '../national.js';
import { PLACE } from '../place.js';
import { allRecords } from '../records.js';
import { rtiLetter } from '../rti.js';
import { isVillage, notVillage, words } from '../sectors.js';
import { connectFromSelection } from './connect.js';
import { pickOffice } from './office.js';
import { ageNote, fromDocuments } from './officialDocuments.js';
import { contactLine, fixed, officeName, respond } from './respond.js';
import { select } from './select.js';
import { aboutWorks, evidenceOf, hasAmounts, write } from './write.js';

const byId = new Map(allRecords.map((r) => [r.id, r]));
const NEWS = words('news|latest|recent|updates?\\b|kotha|taaja', 'వార్త|అప్డేట్|అప్‌డేట్|కొత్త|తాజా|ख़बर|खबर|समाचार|अपडेट|नई|नया|ताज़ा|ताजा');
const ASKS_RULES = /fee|charge|document|paper|proof|procedure|process|require|need|eligib|apply|application|time limit|days|rule/i;

// The RTI Act only says "the fee as may be prescribed". The amounts are in the Andhra Pradesh rules,
// which the AI often fails to pick, so code adds that record to every RTI fee question.
const RTI_NAMED = words('rti\\b|right to information', 'ఆర్టీఐ|ఆర్‌టీఐ|సమాచార హక్కు|आरटीआई|आर\\.टी\\.आई|सूचना का अधिकार');
const FEE_ASKED = words('fees?\\b|charges?\\b', 'ఫీజు|ఫీజ్|రుసుము|शुल्क|फीस|फ़ीस');
const asksRtiFee = (question) => RTI_NAMED.test(question) && FEE_ASKED.test(question);

function noEvidence(turn, s, office, department, complaining) {
  const { language, phone, elsewhere, base } = turn;
  if (isNational(s)) {
    return respond({ ...base, status: 'no_evidence', reply: nationalNoRecord(language, department), office: department });
  }
  const routed = department && office === department;
  const reply = routed
    ? `${C.ROUTED[language].replace('{department}', department.short[language])} ${C.HELPLINE[language]}`
    : (elsewhere ? C.OTHER_VILLAGE : C.NO_EVIDENCE)[language].replace('{office}', officeName(office, language)) +
      (complaining && !phone ? ` ${C.HELPLINE[language]}` : '');
  return respond({ ...base, status: 'no_evidence', reply, office, helpline: routed || complaining });
}

async function documentReply(turn, s, department, complaining) {
  const { clean, language, base } = turn;
  const found = await fromDocuments(clean, s.searchWords, language);
  if (!found) return null;
  const { doc } = found.passage;
  // A state document comes from the department that does the work.
  const own = departmentOffice(doc.department);
  const goTo = doc.kb === 'ap' ? own ?? department : department ?? own;
  const lines = [found.reply, ageNote(doc, language), goTo && C.GO_TO[language].replace('{office}', officeName(goTo, language))];
  return respond({ ...base, status: 'answered', reply: lines.filter(Boolean).join(' '), sources: [sourceOf(found.passage)], office: goTo, helpline: complaining });
}

async function recordReply(turn, s, records, office, complaining) {
  const { clean, language, phone, base } = turn;
  const evidence = records.map(evidenceOf);
  const reply = await write(clean, evidence, language, phone);
  if (!reply) return null;

  const work = evidence.find(hasAmounts);
  const works = evidence.filter((r) => r.type === 'work');
  const letter = phone ? null : rtiLetter(works, language);
  const nextStep = works.length || complaining || s.wantsContact;
  const spoken = () => [aboutWorks(reply, works, language, phone), nextStep ? contactLine(office, language) : C.FOLLOW_UP[language]];
  const written = () => [aboutWorks(reply, works, language), complaining && C.HELPLINE[language], letter && C.RTI_OFFER[language], C.FOLLOW_UP[language]];
  return respond({
    ...base,
    status: 'answered',
    letter,
    reply: (phone ? spoken() : written()).filter(Boolean).join(' '),
    amounts: work ? { planned: work.planned, spent: work.spent, balance: work.balance } : null,
    sources: [...new Map(records.map((r) => [r.source.url + r.source.title, r.source])).values()],
    office: s.wantsContact || complaining || (phone && nextStep) ? office : null,
    helpline: complaining,
  });
}

export async function aiReply(turn) {
  const { clean, past, lastAsked, connecting, complaint, ownCase, elsewhere, base } = turn;
  const s = await select(connecting && lastAsked ? lastAsked : clean, connecting ? [] : past);
  if (connecting) return connectFromSelection(turn, s);
  if (s.isGreeting) return respond({ ...base, status: 'answered', reply: C.GREETING[turn.language] });
  if (!s.inScope) return fixed(turn, C.OUT_OF_SCOPE, 'out_of_scope');
  if (s.unclear === 'place' && !elsewhere) return fixed(turn, C.WHICH_VILLAGE);
  // Words to look up mean the matter is clear enough, whatever the AI ticked.
  if (s.unclear === 'issue' && !s.searchWords) return fixed(turn, C.FOLLOW_UP);

  // A bill, tax or loan never gets village figures, even if the AI picks them. A follow-up counts too.
  const personal = notVillage(clean) || (!isVillage(clean) && notVillage(lastAsked));
  const picked = asksRtiFee(clean) ? [PLACE.rtiFeeRecord, ...s.recordIds] : s.recordIds;
  const records = [...new Set(ownCase ? [] : picked)]
    .map((id) => byId.get(id))
    .filter((r) => r && !((personal || elsewhere) && r.type === 'work'))
    .slice(0, 3);
  const complaining = complaint || (s.wantsContact && ['workIncomplete', 'workQuality'].includes(s.issueType));
  // Village works go to the panchayat offices; anything else goes to its department.
  const department = departmentOffice(s.departmentCode);
  const office = (!records.some((r) => r.type === 'work') && department) || pickOffice(s.issueType, records);

  // The records come first. A release only holds a title, so its document may say more. Latest news is
  // the releases themselves, and no document says why one person's pension or bill went wrong.
  const news = records.length > 1 && NEWS.test(clean);
  const trouble = (ownCase || complaining || s.wantsContact) && !ASKS_RULES.test(s.searchWords);
  if (records.every((r) => r.type === 'release') && s.searchWords && !elsewhere && !news && !trouble) {
    const found = await documentReply(turn, s, department, complaining);
    if (found) return found;
  }
  const answered = records.length ? await recordReply(turn, s, records, office, complaining) : null;
  return answered ?? noEvidence(turn, s, office, department, complaining);
}
