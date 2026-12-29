import * as C from './constants.js';
import { feeOrders, findPassages, passageWith, sourceOf } from './documents.js';
import { departmentOffice, DEPARTMENT_LIST, HELPLINE_PHONE } from './departments.js';
import { allRecords, lastUpdated } from './records.js';
import { isNational, LEVELS, nationalNoRecord, NO_NATIONAL_RECORD } from './national.js';
import { rtiLetter, rtiRequest } from './rti.js';
import { chat } from './sarvam.js';
import { approvalNote, asksWorks, HOME, HOME_NAME, isComplaint, isVillage, noRecordFor, notVillage, otherVillage, saysOurVillage, sectorAnswer, spendingNote, words } from './sectors.js';
import { isDanger, isOwnCase, isPolitics, isSickAnimal, isVague, unnamedVillage, wantsConnection } from './safety.js';
import { numbersMatch, parseJson, redact, rupees, withoutQuestions, wordNumbers } from './text.js';

const byId = new Map(allRecords.map((r) => [r.id, r]));

const SELECT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['inScope', 'isGreeting', 'unclear', 'level', 'departmentCode', 'recordIds', 'searchWords', 'issueType', 'wantsContact'],
  properties: {
    inScope: { type: 'boolean' },
    isGreeting: { type: 'boolean' },
    unclear: { type: 'string', enum: ['none', 'place', 'issue'] },
    level: { type: 'string', enum: LEVELS },
    departmentCode: { type: 'string', enum: [...C.DEPARTMENT_CODES, 'none'] },
    recordIds: { type: 'array', items: { type: 'string' }, maxItems: 3 },
    searchWords: { type: 'string' },
    issueType: { type: 'string', enum: C.ISSUE_TYPES },
    // Last on purpose: after a true or false the model sometimes prints spaces until it is cut off.
    wantsContact: { type: 'boolean' },
  },
};

const index = allRecords
  .map((r) => JSON.stringify({ id: r.id, type: r.type, title: r.title, sector: r.sector, about: r.type === 'work' ? undefined : r.text?.slice(0, 200), year: r.year, publishedOn: r.publishedOn }))
  .join('\n');

async function select(question, history) {
  const user = `DEPARTMENTS:\n${DEPARTMENT_LIST}\n\nRECORDS:\n${index}\n\nHISTORY:\n${history.map((h) => `${h.role}: ${h.text}`).join('\n')}\n\nMESSAGE:\n${question}`;
  for (let attempt = 1; ; attempt++) {
    const said = await chat(C.SELECT_PROMPT, user, SELECT_SCHEMA);
    try {
      const s = parseJson(said);
      if (typeof s.inScope === 'boolean' && Array.isArray(s.recordIds)) return s;
    } catch {
      // Not JSON at all: ask once more.
    }
    if (attempt === 2) throw new Error('Bad selection from the model');
  }
}

function pickOffice(issueType, records) {
  if (issueType === 'other') return C.OFFICES.districtPanchayatOfficer;
  const poorWork = issueType === 'workIncomplete' || issueType === 'workQuality';
  if (poorWork && records.some((r) => r.agency === 'panchayatRajEngineering')) return C.OFFICES.panchayatRajEngineer;
  return C.OFFICES.panchayatSecretary;
}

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
    said.includes(C.GO_TO[language].replace('{office}', officeName(d, language))) ||
    said.includes(ROUTED_TO(language).replace('{department}', d.short[language])));
};
const GENERAL = ['RTG', 'GAD', 'GWS']; // what the AI picks when no subject was named
const NEWS = words('news|latest|recent|updates?\\b|kotha|taaja', 'వార్త|అప్డేట్|అప్‌డేట్|కొత్త|తాజా|ख़बर|खबर|समाचार|अपडेट|नई|नया|ताज़ा|ताजा');
const ASKS_RULES = /fee|charge|document|paper|proof|procedure|process|require|need|eligib|apply|application|time limit|days|rule/i;

// The RTI Act only says "the fee as may be prescribed". The amounts are in the Andhra Pradesh rules,
// which the AI often fails to pick, so code adds that record to every RTI fee question.
const RTI_NAMED = words('rti\\b|right to information', 'ఆర్టీఐ|ఆర్‌టీఐ|సమాచార హక్కు|आरटीआई|आर\\.टी\\.आई|सूचना का अधिकार');
const FEE_ASKED = words('fees?\\b|charges?\\b', 'ఫీజు|ఫీజ్|రుసుము|शुल्क|फीस|फ़ीस');
const asksRtiFee = (question) => RTI_NAMED.test(question) && FEE_ASKED.test(question);

const officeName = (office, language) => office[language === 'tenglish' ? 'en' : language];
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
function respond({ status, reply, amounts = null, sources = [], office = null, question, language, phone, helpline = false, letter = null }) {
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

const hasAmounts = (r) => r.type === 'work' && Number.isFinite(r.planned) && Number.isFinite(r.spent);
const withBalance = (r) => (hasAmounts(r) ? { ...r, balance: r.planned - r.spent } : r);

// A document or release has no money. Its empty fields are left out, or the AI talks
// about missing spending and sample data when answering about the RTI fee.
function evidenceOf(record) {
  if (record.type === 'work') return withBalance(record);
  const { isDemo, ...source } = record.source;
  const full = { ...record, title: record.title.en, source: isDemo ? record.source : source };
  return Object.fromEntries(Object.entries(full).filter(([, value]) => value !== null));
}

export const replyRules = (evidence, phone = false) => [
  evidence.some((r) => r.type === 'work') && C.VILLAGE_RULE,
  evidence.some((r) => r.source.isDemo) && C.DEMO_RULE,
  evidence.some((r) => r.spent === null) && C.NO_SPENDING_RULE,
  evidence.some((r) => r.type === 'release') && (phone ? C.RELEASE_FACTS : C.RELEASE_RULE),
  phone && C.PHONE_RULE,
].filter(Boolean).join(' ');

async function write(question, evidence, language, phone) {
  const prompt = C.REPLY_PROMPT.replace('{LANGUAGE}', C.LANGUAGES[language].name);
  const system = [prompt, replyRules(evidence, phone)].filter(Boolean).join(' ');
  const user = `EVIDENCE:\n${JSON.stringify(evidence)}\n\nQUESTION:\n${question}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = withoutQuestions(await chat(system, user));
    if (reply && numbersMatch(reply, evidence)) return reply;
  }
  const work = evidence.find(hasAmounts);
  if (!work) return null;
  const title = work.title[language === 'tenglish' ? 'te' : language] ?? work.title.en;
  return C.FALLBACK[language]
    .replace('{title}', title)
    .replace('{planned}', rupees(work.planned))
    .replace('{spent}', rupees(work.spent))
    .replace('{balance}', rupees(work.balance));
}

const DOCUMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['answered', 'quote', 'reply'],
  properties: { answered: { type: 'boolean' }, quote: { type: 'string' }, reply: { type: 'string' } },
};

// { reply, passage } from the official documents, or null when they do not answer.
async function fromDocuments(question, searchWords, language) {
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
function ageNote({ publishedOn }, language) {
  if (!publishedOn) return C.CHECK_FIRST[language];
  const old = Date.now() - Date.parse(publishedOn) > 365 * 86_400_000;
  return old && C.OLD_DOCUMENT[language].replace('{year}', publishedOn.slice(0, 4));
}

// Said by code, not left to the AI: the village, then missing spending and approvals.
function aboutWorks(reply, works, language, phone) {
  if (!works.length) return reply;
  const named = new RegExp(HOME, 'i').test(reply) ? reply : `${HOME_NAME[language]}: ${reply}`;
  return [named, spendingNote(works, language), !phone && approvalNote(works, language)].filter(Boolean).join(' ');
}

// The one thing a phone caller is told to do next.
const contactLine = (office, language) => C.CONTACT[language].replace('{office}', officeName(office, language));

export async function answer({ question, language, history, channel }) {
  // Cut before redacting, with room to spare, so a huge message costs little and no secret is split at 500.
  const tidy = (text) => redact(text.slice(0, 2000)).slice(0, 500);
  const clean = tidy(question.trim());
  const past = history.slice(-6).map((h) => ({ role: h.role, text: tidy(h.text) }));
  const phone = channel === 'phone';
  const base = { question: clean, language, phone };

  // Decided in this order, before any AI call (DECISIONS.md).
  const fixed = (sentence, status = 'answered') => respond({ ...base, status, reply: sentence[language] });
  if (isDanger(clean)) return fixed(C.DANGER);
  if (clean.includes('[removed]')) return fixed(C.STOP_SHARING); // the voice route removes it first
  if (isSickAnimal(clean)) return fixed(C.SICK_ANIMAL);
  if (isPolitics(clean)) return fixed(C.OUT_OF_SCOPE, 'out_of_scope');
  if (isVague(clean)) return fixed(C.FOLLOW_UP);

  // "Connect me" is about the question before it, unless it says what it is about.
  const lastAsked = past.findLast((h) => h.role === 'user' && !wantsConnection(h.text))?.text ?? '';
  const connecting = wantsConnection(clean);
  const withLetter = (about) => !isOwnCase(about) && hadNoRecord(past, language);
  const connect = (office, about, letter) =>
    respond({
      ...base,
      question: about,
      status: 'answered',
      reply: (phone ? C.CONNECT_PHONE : C.CONNECT)[language].replace('{office}', officeName(office, language)),
      office,
      letter: phone ? null : letter ?? rtiRequest(about, officeName(office, language), language),
    });
  if (connecting) {
    const before = lastAsked && !otherVillage(lastAsked) ? sectorAnswer(lastAsked, language, allRecords) : null;
    if (before) return connect(C.OFFICES.panchayatSecretary, lastAsked, rtiLetter(before.works, language));
    const same = lastAsked && namedBefore(past, language);
    if (same) return connect(same, lastAsked, withLetter(lastAsked) ? null : '');
  }

  // Sector questions, money questions and complaints about a known topic need no AI.
  const complaint = isComplaint(clean);
  const ownCase = isOwnCase(clean);
  // Another village, named now or in the question this one follows, never gets our figures.
  if (unnamedVillage(clean) && !otherVillage(clean) && !otherVillage(lastAsked)) return fixed(C.WHICH_VILLAGE);
  const elsewhere = otherVillage(clean) || (!saysOurVillage(clean) && otherVillage(lastAsked));
  const quick = elsewhere || ownCase || connecting ? null : sectorAnswer(clean, language, allRecords);
  if (quick && phone) {
    const office = C.OFFICES.panchayatSecretary;
    return respond({ ...base, status: 'answered', ...quick, reply: `${quick.total} ${contactLine(office, language)}`, office });
  }
  if (quick) {
    const office = complaint ? C.OFFICES.panchayatSecretary : null;
    const contact = office ? ` ${contactLine(office, language)}` : '';
    const help = complaint ? ` ${C.HELPLINE[language]}` : '';
    const letter = rtiLetter(quick.works, language);
    const offer = letter ? ` ${C.RTI_OFFER[language]}` : '';
    const reply = `${quick.reply}${contact}${help}${offer} ${C.FOLLOW_UP[language]}`;
    return respond({ ...base, status: 'answered', ...quick, reply, office, helpline: complaint, letter });
  }

  // "Vadlamudi" alone, said after a question about works, is still a question about works.
  const namedNow = otherVillage(clean) && clean.split(/\s+/).length <= 3 && asksWorks(lastAsked);
  const missing = elsewhere && (asksWorks(clean) || namedNow);
  if (missing || noRecordFor(clean, allRecords)) {
    const office = C.OFFICES.panchayatSecretary;
    const reply = (missing ? C.OTHER_VILLAGE : C.NO_EVIDENCE)[language].replace('{office}', officeName(office, language));
    const help = complaint && !phone ? ` ${C.HELPLINE[language]}` : '';
    return respond({ ...base, status: 'no_evidence', reply: reply + help, office, helpline: complaint });
  }

  const s = await select(connecting && lastAsked ? lastAsked : clean, connecting ? [] : past);
  if (connecting) {
    const about = lastAsked || clean;
    const named = departmentOffice(s.departmentCode);
    // With nothing asked before and no subject in the message, there is no office to name.
    if (!lastAsked && (!named || GENERAL.includes(s.departmentCode))) return fixed(C.CONNECT_ABOUT);
    return connect(named ?? pickOffice(s.issueType, []), about, lastAsked && withLetter(about) ? null : '');
  }
  if (s.isGreeting) return respond({ ...base, status: 'answered', reply: C.GREETING[language] });
  if (!s.inScope) return fixed(C.OUT_OF_SCOPE, 'out_of_scope');
  if (s.unclear === 'place' && !elsewhere) return fixed(C.WHICH_VILLAGE);
  // Words to look up mean the matter is clear enough, whatever the AI ticked.
  if (s.unclear === 'issue' && !s.searchWords) return fixed(C.FOLLOW_UP);

  // A bill, tax or loan never gets village figures, even if the AI picks them. A follow-up counts too.
  const personal = notVillage(clean) || (!isVillage(clean) && notVillage(lastAsked));
  const picked = asksRtiFee(clean) ? ['doc-rti-fee', ...s.recordIds] : s.recordIds;
  const records = [...new Set(ownCase ? [] : picked)]
    .map((id) => byId.get(id))
    .filter((r) => r && !((personal || elsewhere) && r.type === 'work'))
    .slice(0, 3);
  const complaining = complaint || (s.wantsContact && ['workIncomplete', 'workQuality'].includes(s.issueType));
  // Village works go to the panchayat offices; anything else goes to its department.
  const department = departmentOffice(s.departmentCode);
  const office = (!records.some((r) => r.type === 'work') && department) || pickOffice(s.issueType, records);
  const noEvidence = () => {
    if (isNational(s)) {
      return respond({ ...base, status: 'no_evidence', reply: nationalNoRecord(language, department), office: department });
    }
    const routed = department && office === department;
    const reply = routed
      ? `${C.ROUTED[language].replace('{department}', department.short[language])} ${C.HELPLINE[language]}`
      : (elsewhere ? C.OTHER_VILLAGE : C.NO_EVIDENCE)[language].replace('{office}', officeName(office, language)) +
        (complaining && !phone ? ` ${C.HELPLINE[language]}` : '');
    return respond({ ...base, status: 'no_evidence', reply, office, helpline: routed || complaining });
  };
  // The records come first. A release only holds a title, so its document may say more. Latest news is
  // the releases themselves, and no document says why one person's pension or bill went wrong.
  const news = records.length > 1 && NEWS.test(clean);
  const trouble = (ownCase || complaining || s.wantsContact) && !ASKS_RULES.test(s.searchWords);
  if (records.every((r) => r.type === 'release') && s.searchWords && !elsewhere && !news && !trouble) {
    const found = await fromDocuments(clean, s.searchWords, language);
    if (found) {
      const { doc } = found.passage;
      // A state document comes from the department that does the work.
      const own = departmentOffice(doc.department);
      const goTo = doc.kb === 'ap' ? own ?? department : department ?? own;
      const lines = [found.reply, ageNote(doc, language), goTo && C.GO_TO[language].replace('{office}', officeName(goTo, language))];
      return respond({ ...base, status: 'answered', reply: lines.filter(Boolean).join(' '), sources: [sourceOf(found.passage)], office: goTo, helpline: complaining });
    }
  }
  if (!records.length) return noEvidence();

  const evidence = records.map(evidenceOf);
  const reply = await write(clean, evidence, language, phone);
  if (!reply) return noEvidence();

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
