// Everything code could not settle: the AI picks, code checks, and code words the next step.
import * as C from '../constants.js';
import { departmentOffice } from '../departments.js';
import { allDocuments, findPassages, heldBack, sourceOf } from '../documents.js';
import { isNational, nationalNoRecord } from '../national.js';
import { PLACE } from '../place.js';
import { allRecords } from '../records.js';
import { rtiLetter } from '../rti.js';
import { rankDepartments } from '../router/lexicon.js';
import { isVillage, notVillage, words } from '../sectors.js';
import { askMatter, moneyForDepartment } from './citizen.js';
import { connectFromSelection } from './connect.js';
import { fromLiveSources } from './live.js';
import { pickOffice } from './office.js';
import { ageNote, fromDocuments } from './officialDocuments.js';
import { contactLine, fixed, officeName, respond } from './respond.js';
import { select } from './select.js';
import { aboutWorks, evidenceOf, hasAmounts, write } from './write.js';

const byId = new Map(allRecords.map((r) => [r.id, r]));
const NEWS = words('news|latest|recent|updates?\\b|kotha|taaja', 'వార్త|అప్డేట్|అప్‌డేట్|కొత్త|తాజా|ख़बर|खबर|समाचार|अपडेट|नई|नया|ताज़ा|ताजा');
// Something was taken away or never came. A list of services does not answer that.
const WENT_WRONG = words(
  '(?:was|were|been|got|is|has) (?:removed|deleted|cancelled|canceled|rejected|stopped|cut)|(?:not|n.t|never) (?:been )?(?:received|credited|come|arrived)|(?:tee?sesaru|tolaginch|raddu|raledu|rale\\b|padaledu|aagipo)',
  'తీసేశ|తొలగించ|రద్దు|రాలేదు|పడలేదు|ఆగిపో|తిరస్కరిం|काट दिया|कट गया|हटा दिया|रद्द|नहीं मिल|नहीं आ|बंद हो ग|खारिज',
);
const HOW_TO = words('how (?:to|do|can)|what (?:documents|papers)|\\bela\\b|kaise', 'ఎలా|ఏ పత్రా|कैसे|कौन से दस्तावे');
const ASKS_RULES = /fee|charge|document|paper|proof|procedure|process|require|need|eligib|apply|application|time limit|days|rule/i;

// The RTI Act only says "the fee as may be prescribed". The amounts are in the Andhra Pradesh rules,
// which the AI often fails to pick, so code adds that record to every RTI fee question.
const RTI_NAMED = words('rti\\b|right to information', 'ఆర్టీఐ|ఆర్‌టీఐ|సమాచార హక్కు|आरटीआई|आर\\.टी\\.आई|सूचना का अधिकार');
const FEE_ASKED = words('fees?\\b|charges?\\b', 'ఫీజు|ఫీజ్|రుసుము|शुल्क|फीस|फ़ीस');
const asksRtiFee = (question) => RTI_NAMED.test(question) && FEE_ASKED.test(question);

// Papers of the same department on a near subject. They are offered to read, never as the answer.
function nearestPapers({ settled, trace }, { searchWords }) {
  const found = findPassages(`${searchWords} ${settled.about}`, { limit: 8 }).filter((p) => p.doc.department === trace.code && p.doc.family !== 'budget');
  return [...new Map(found.map((p) => [p.doc.id, { title: p.doc.title, url: `${p.doc.url}#page=${p.page}` }])).values()].slice(0, 2);
}

function noEvidence(turn, s, office, department, complaining) {
  const { language, phone, elsewhere, base } = turn;
  if (isNational(s)) {
    return respond({ ...base, status: 'no_evidence', reply: nationalNoRecord(language, department), office: department });
  }
  const routed = department && office === department;
  const own = routed ? allDocuments.filter((d) => d.department === turn.trace.code && ['scheme', 'service', 'charter', 'order', 'law', 'office'].includes(d.family) && !heldBack(d)) : [];
  if (routed && !phone) turn.trace.nearest = nearestPapers(turn, s);
  const looked = !phone && (own.length ? s.searchWords && C.LOOKED : C.NONE_HELD);
  const reply = routed
    ? [C.ROUTED[language].replace('{department}', department.short[language]), looked && looked[language], C.HELPLINE[language]].filter(Boolean).join(' ')
    : (elsewhere ? C.OTHER_VILLAGE : C.NO_EVIDENCE)[language].replace('{office}', officeName(office, language)) +
      (complaining && !phone ? ` ${C.HELPLINE[language]}` : '');
  return respond({ ...base, status: 'no_evidence', reply, office, helpline: routed || complaining });
}

// Someone who asks for sources or dates is told them in words, not only on the card.
const ASKS_SOURCE = words('sources?\\b|research|verify|official guidance|what is their date|which date|how old|published|aadharam', 'ఆధార|పరిశోధన|ఏ తేదీ|प्रमाणिक|स्रोत|शोध|किस तारीख');
function datesLine({ doc }, language) {
  return C.DATES[language].replace('{issuer}', doc.issuer).replace('{published}', doc.publishedOn ?? C.NOT_STATED[language]).replace('{checked}', doc.checkedOn);
}

async function documentReply(turn, s, department, complaining) {
  const { language, phone, base, settled, trace } = turn;
  const question = settled.about;
  const found = (await fromDocuments(question, s.searchWords, language, settled)) ?? (await fromLiveSources(turn, department, s.searchWords));
  if (!found) return null;
  const { doc } = found.passage;
  const { conflict } = found;
  const old = ageNote(doc, language);
  trace.passages = [{ passage: found.passage, quote: found.quote }, ...(conflict ? [{ passage: conflict.passage, quote: conflict.line }] : [])];
  Object.assign(trace, { stale: !!old, conflict: !!conflict });
  // A state document comes from the department that does the work.
  const own = departmentOffice(doc.department);
  const goTo = doc.kb === 'ap' ? own ?? department : department ?? own;
  trace.code = goTo === own ? doc.department : trace.code;
  const lines = [
    found.reply,
    conflict && C.CONFLICT[language].replace('{title}', conflict.passage.doc.title).replace('{figure}', conflict.figure),
    !phone && ASKS_SOURCE.test(question.normalize('NFC')) && datesLine(found.passage, language),
    old,
    goTo && C.GO_TO[language].replace('{office}', officeName(goTo, language)),
  ];
  const sources = [found.passage, conflict?.passage].filter(Boolean).map(sourceOf);
  return respond({ ...base, status: 'answered', reply: lines.filter(Boolean).join(' '), sources, office: goTo, helpline: complaining });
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

// The words settle the department first, then the AI, then a strong match of words when the AI has none.
function departmentCodeOf({ settled }, s) {
  if (settled.code) return settled.code;
  if (departmentOffice(s.departmentCode)) return s.departmentCode;
  const [top, next] = isNational(s) ? [] : rankDepartments(settled.about);
  // One listed word is enough when no other department has it: "temple" is Revenue.
  return top?.score >= 2 || (top?.score >= 1 && !isVillage(settled.about) && !(next?.score >= top.score)) ? top.code : null;
}

export async function aiReply(turn) {
  const { clean, past, lastAsked, connecting, complaint, ownCase, elsewhere, base, settled, trace } = turn;
  const s = await select(connecting && lastAsked ? lastAsked : settled.about, connecting ? [] : past);
  if (connecting) return connectFromSelection(turn, s);
  if (s.isGreeting) return fixed(turn, C.GREETING);
  // "Machilipatnam port" is government business, whatever the AI ticked.
  if (!s.inScope && !settled.code && !(rankDepartments(settled.about)[0]?.score >= 2)) return fixed(turn, C.OUT_OF_SCOPE, 'out_of_scope');
  if (s.unclear === 'place' && !elsewhere && !settled.code) return fixed(turn, C.WHICH_VILLAGE);
  // Words to look up mean the matter is clear enough, whatever the AI ticked.
  if (s.unclear === 'issue' && !s.searchWords && !settled.code && !turn.matters.length) return fixed(turn, C.FOLLOW_UP);

  // A bill, tax or loan never gets village figures, even if the AI picks them. A follow-up counts too.
  const personal = notVillage(clean) || (!isVillage(clean) && notVillage(lastAsked));
  const notOurs = personal || elsewhere || settled.area === 'urban' || (settled.code && settled.code !== 'PRR');
  const picked = asksRtiFee(clean) ? [PLACE.rtiFeeRecord, ...s.recordIds] : s.recordIds;
  const records = [...new Set(ownCase ? [] : picked)]
    .map((id) => byId.get(id))
    .filter((r) => r && !(notOurs && r.type === 'work'))
    .slice(0, 3);
  const complaining = complaint || (s.wantsContact && ['workIncomplete', 'workQuality'].includes(s.issueType));
  // Village works go to the panchayat offices; anything else goes to its department.
  const code = departmentCodeOf(turn, s);
  const department = departmentOffice(code);
  const office = (!records.some((r) => r.type === 'work') && department) || pickOffice(s.issueType, records);
  Object.assign(trace, { code: office === department ? code : null, panchayat: office !== department, reason: settled.code ? settled.boundary : null, changedFrom: settled.changedFrom });

  // The records come first. A release only holds a title, so its document may say more. Latest news is
  // the releases themselves, and no document says why one person's pension or bill went wrong.
  const news = records.length > 1 && NEWS.test(clean);
  const said = clean.normalize('NFC');
  const howTo = HOW_TO.test(said);
  const trouble = !howTo && (WENT_WRONG.test(said) || ((ownCase || complaining || s.wantsContact) && !ASKS_RULES.test(s.searchWords)));
  if (records.every((r) => r.type === 'release') && s.searchWords && !elsewhere && !news && !trouble) {
    const found = await documentReply(turn, s, department, complaining);
    if (found) return found;
  }
  const money = !ownCase && !elsewhere && moneyForDepartment(turn, code);
  if (money) return money;
  const answered = records.length ? await recordReply(turn, s, records, office, complaining) : null;
  if (answered) return answered;
  const unknown = !records.length && !department && !isNational(s) && !isVillage(clean) && !elsewhere && !complaining && !settled.about.includes('(') && !lastAsked;
  return (unknown && askMatter(turn)) || noEvidence(turn, s, office, department, complaining || (!department && turn.past.length > 0));
}
