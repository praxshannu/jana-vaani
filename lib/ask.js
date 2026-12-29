import * as C from './constants.js';
import { departmentOffice, DEPARTMENT_LIST, HELPLINE_PHONE } from './departments.js';
import { allRecords, lastUpdated } from './records.js';
import { chat } from './sarvam.js';
import { asksWorks, isComplaint, isVillage, noRecordFor, notVillage, otherVillage, saysOurVillage, sectorAnswer } from './sectors.js';
import { numbersMatch, redact, rupees } from './text.js';

const byId = new Map(allRecords.map((r) => [r.id, r]));

const SELECT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['inScope', 'isGreeting', 'departmentCode', 'recordIds', 'wantsContact', 'issueType'],
  properties: {
    inScope: { type: 'boolean' },
    isGreeting: { type: 'boolean' },
    departmentCode: { type: 'string', enum: [...C.DEPARTMENT_CODES, 'none'] },
    recordIds: { type: 'array', items: { type: 'string' }, maxItems: 3 },
    wantsContact: { type: 'boolean' },
    issueType: { type: 'string', enum: C.ISSUE_TYPES },
  },
};

const index = allRecords
  .map((r) => JSON.stringify({ id: r.id, type: r.type, title: r.title, sector: r.sector, about: r.type === 'work' ? undefined : r.text?.slice(0, 200), year: r.year, publishedOn: r.publishedOn }))
  .join('\n');

async function select(question, history) {
  const user = `DEPARTMENTS:\n${DEPARTMENT_LIST}\n\nRECORDS:\n${index}\n\nHISTORY:\n${history.map((h) => `${h.role}: ${h.text}`).join('\n')}\n\nMESSAGE:\n${question}`;
  const s = JSON.parse(await chat(C.SELECT_PROMPT, user, SELECT_SCHEMA));
  if (typeof s.inScope !== 'boolean' || !Array.isArray(s.recordIds)) throw new Error('Bad selection from the model');
  return s;
}

function pickOffice(issueType, records) {
  if (issueType === 'other') return C.OFFICES.districtPanchayatOfficer;
  const poorWork = issueType === 'workIncomplete' || issueType === 'workQuality';
  if (poorWork && records.some((r) => r.agency === 'panchayatRajEngineering')) return C.OFFICES.panchayatRajEngineer;
  return C.OFFICES.panchayatSecretary;
}

const officeName = (office, language) => office[language === 'tenglish' ? 'en' : language];

function shareText(question, office, source, language, helpline) {
  const L = C.LABELS[language];
  return [
    'JANA VAANI',
    `${L.question}: ${question}`,
    `${L.contact}: ${officeName(office, language)}`,
    `${L.carry}: ${office.carry.join(', ')}`,
    helpline && `${L.complaints}: ${HELPLINE_PHONE}`,
    source && `${L.source}: ${source.isDemo ? 'DEMO DATA' : source.url}`,
    L.notice,
  ].filter(Boolean).join('\n');
}

function respond({ status, reply, amounts = null, sources = [], office = null, question, language, helpline = false }) {
  return {
    status,
    reply,
    amounts,
    sources,
    office: office && { name: officeName(office, language), phone: office.phone, carry: office.carry },
    shareText: office ? shareText(question, office, sources[0], language, helpline) : null,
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

export const replyRules = (evidence) => [
  evidence.some((r) => r.type === 'work') && C.VILLAGE_RULE,
  evidence.some((r) => r.source.isDemo) && C.DEMO_RULE,
  evidence.some((r) => r.spent === null) && C.NO_SPENDING_RULE,
  evidence.some((r) => r.type === 'release') && C.RELEASE_RULE,
].filter(Boolean).join(' ');

async function write(question, evidence, language) {
  const prompt = C.REPLY_PROMPT.replace('{LANGUAGE}', C.LANGUAGES[language].name);
  const system = [prompt, replyRules(evidence)].filter(Boolean).join(' ');
  const user = `EVIDENCE:\n${JSON.stringify(evidence)}\n\nQUESTION:\n${question}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await chat(system, user);
    if (numbersMatch(reply, evidence)) return reply;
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

export async function answer({ question, language, history }) {
  const clean = redact(question.trim()).slice(0, 500);
  const past = history.slice(-6).map((h) => ({ role: h.role, text: redact(h.text).slice(0, 500) }));
  const base = { question: clean, language };

  // Sector questions, money questions and complaints about a known topic need no AI.
  const complaint = isComplaint(clean);
  // Another village, named now or in the question this one follows, never gets our figures.
  const lastAsked = past.findLast((h) => h.role === 'user')?.text ?? '';
  const elsewhere = otherVillage(clean) || (!saysOurVillage(clean) && otherVillage(lastAsked));
  const quick = elsewhere ? null : sectorAnswer(clean, language, allRecords);
  if (quick) {
    const office = complaint ? C.OFFICES.panchayatSecretary : null;
    const contact = office ? ` ${C.CONTACT[language].replace('{office}', officeName(office, language))}` : '';
    const help = complaint ? ` ${C.HELPLINE[language]}` : '';
    return respond({ ...base, status: 'answered', ...quick, reply: quick.reply + contact + help, office, helpline: complaint });
  }

  if ((elsewhere && asksWorks(clean)) || noRecordFor(clean, allRecords)) {
    const office = C.OFFICES.panchayatSecretary;
    const reply = C.NO_EVIDENCE[language].replace('{office}', officeName(office, language));
    const help = complaint ? ` ${C.HELPLINE[language]}` : '';
    return respond({ ...base, status: 'no_evidence', reply: reply + help, office, helpline: complaint });
  }

  const s = await select(clean, past);
  if (s.isGreeting) return respond({ ...base, status: 'answered', reply: C.GREETING[language] });
  if (!s.inScope) return respond({ ...base, status: 'out_of_scope', reply: C.OUT_OF_SCOPE[language] });

  // A bill, tax or loan never gets village figures, even if the AI picks them. A follow-up counts too.
  const personal = notVillage(clean) || (!isVillage(clean) && notVillage(lastAsked));
  const records = [...new Set(s.recordIds)]
    .map((id) => byId.get(id))
    .filter((r) => r && !((personal || elsewhere) && r.type === 'work'))
    .slice(0, 3);
  // Village works go to the panchayat offices; anything else goes to its department.
  const department = departmentOffice(s.departmentCode);
  const office = (!records.some((r) => r.type === 'work') && department) || pickOffice(s.issueType, records);
  const noEvidence = () => {
    const routed = department && office === department;
    const reply = routed
      ? `${C.ROUTED[language].replace('{department}', department.short[language])} ${C.HELPLINE[language]}`
      : C.NO_EVIDENCE[language].replace('{office}', officeName(office, language)) + (complaint ? ` ${C.HELPLINE[language]}` : '');
    return respond({ ...base, status: 'no_evidence', reply, office, helpline: routed || complaint });
  };
  if (!records.length) return noEvidence();

  const evidence = records.map(evidenceOf);
  const reply = await write(clean, evidence, language);
  if (!reply) return noEvidence();

  const work = evidence.find(hasAmounts);
  return respond({
    ...base,
    status: 'answered',
    reply: complaint ? `${reply} ${C.HELPLINE[language]}` : reply,
    amounts: work ? { planned: work.planned, spent: work.spent, balance: work.balance } : null,
    sources: [...new Map(records.map((r) => [r.source.url + r.source.title, r.source])).values()],
    office: s.wantsContact || complaint ? office : null,
    helpline: complaint,
  });
}
