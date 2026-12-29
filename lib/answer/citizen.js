// Questions about reports, public money, schemes and words, answered by code from official papers
// before any AI call ("Required answer and routing behavior"). Each handler returns a response, or
// null to pass the message on. Any part that evidence supports is said first, then one question.
import { readFileSync } from 'node:fs';
import { departmentOffice } from '../departments.js';
import { allDocuments, buildIndex, findPassages, heldBack, passageWith, sourceOf } from '../documents.js';
import * as I from '../intent.js';
import { HOME } from '../place.js';
import { allRecords } from '../records.js';
import { rtiRequest } from '../rti.js';
import { districtName, districtOf } from '../router/area.js';
import { BOUNDARIES } from '../router/settle.js';
import { MEASURES, districtMoney, latest, moneyFor, passageOf, subjectById, subjectOf, subjectOfDepartment } from '../reports/money.js';
import { isOwnCase } from '../safety.js';
import { otherVillage, sectorAnswer } from '../sectors.js';
import { words } from '../words.js';
import * as W from './citizenWords.js';
import { FOLLOW_UP, OTHER_VILLAGE, OFFICES } from '../constants.js';
import { officeName, respond } from './respond.js';
import { explainTerm } from './terms.js';

const read = (name) => JSON.parse(readFileSync(name, 'utf8'));
const NEEDS = read(new URL('../../data/needs.json', import.meta.url)).needs.map((n) => ({ ...n, pattern: words(n.words.latin, n.words.local) }));
const documentById = (id) => allDocuments.find((d) => d.id === id && !heldBack(d)) ?? null;

// ---- small helpers ----
const say = (turn, sentence, values = {}) => W.fill(sentence[W.sayIn(turn.language)], values);
const office = (turn, code) => officeName(departmentOffice(code), turn.language);
const amountOf = (crore, language) => {
  const n = Math.abs(crore);
  return `₹${n >= 100 ? Math.round(n).toLocaleString('en-IN') : String(n)} ${W.UNIT[W.sayIn(language)]}`;
};
const inWords = (list) => list.join('; ');

// The question we asked in the reply before this one, if any: the message may be its answer.
function openQuestion(turn) {
  const said = turn.past.findLast((h) => h.role === 'assistant')?.text ?? '';
  const asks = { ...W.ASK, district: W.DISTRICT.ask };
  return Object.keys(asks).find((key) => Object.values(asks[key]).some((s) => said.includes(s))) ?? null;
}

// evidence: [{ passage, quote }]. The rest goes into the structured decision (decision.js).
function reply(turn, { lines, evidence = [], officeCode = null, officeAs = null, ...more }) {
  const { trace, base } = turn;
  const named = officeAs ?? (officeCode ? departmentOffice(officeCode) : null);
  // For a question about public money, the paper to show is the report itself.
  const place = named && more.figures?.length ? { ...named, carry: W.CARRY.en, carryIn: W.CARRY } : named;
  // A caller hears the reply, so only its first two parts and the question at its end are said.
  const said = lines.filter(Boolean);
  const spoken = turn.phone && said.length > 3 ? [...said.slice(0, 2), said.at(-1)] : said;
  const unique = [...new Map(evidence.map((e) => [`${e.passage.doc.id} ${e.passage.page}`, e])).values()];
  Object.assign(trace, { code: officeCode ?? more.intent?.department ?? null, passages: unique, reason: 'citizen', ...more });
  return respond({
    ...base,
    status: more.status ?? 'answered',
    reply: spoken.join(' '),
    sources: unique.map((e) => sourceOf(e.passage)),
    office: place,
    letter: more.letter ?? null,
  });
}
const ask = (turn, key, { lines = [], ...more } = {}) =>
  reply(turn, { ...more, lines: [...lines, say(turn, key === 'district' ? W.DISTRICT.ask : W.ASK[key])], clarify: key, missing: W.OPEN[key], nextAction: say(turn, W.NEXT.answer) });

// ---- money ----
const figureCard = (turn, subject) => (found) => {
  const { passage } = passageOf(found.parts[0]);
  return {
    label: found.district ? `${subject.name[W.sayIn(turn.language)]}, ${districtName(found.district, turn.language)}` : subject.name[W.sayIn(turn.language)],
    officialName: subject.official, stage: found.stage, stageLabel: W.STAGE[found.stage][W.sayIn(turn.language)], year: found.year, crore: found.crore, district: found.district,
    until: found.parts[0].until ?? null, page: passage.page, documentId: passage.doc.id, url: `${passage.doc.url}#page=${passage.page}`,
  };
};
const evidenceFor = (...found) => found.filter(Boolean).flatMap((f) => f.parts.map(passageOf));

function sentence(turn, subject, found) {
  const measure = MEASURES.includes(subject.id);
  const key = found.stage === 'revised' ? 'revised' : found.stage === 'actual' && found.crore < 0 && !measure ? 'negative' : `${found.stage}${measure ? 'Measure' : ''}`;
  return say(turn, W.MONEY[key], { year: found.year, amount: amountOf(found.crore, turn.language), name: subject.name[W.sayIn(turn.language)] });
}

function comparison(turn, subject, stage, year) {
  const to = (stage === 'actual' ? latest(subject, 'actual', { until: year ?? '9999' }) : moneyFor(subject, 'budget', year ?? I.currentYear())) ?? latest(subject, stage);
  const from = to && moneyFor(subject, stage, I.yearBefore(to.year));
  if (!from) return stage === 'actual' ? comparison(turn, subject, 'budget', null) : to && { lines: [sentence(turn, subject, to), say(turn, W.MONEY.noYear, { year: I.yearBefore(to.year) })], figures: [to] };
  const [a, b] = [Math.abs(from.crore), Math.abs(to.crore)];
  const values = {
    name: subject.name[W.sayIn(turn.language)], from: from.year, to: to.year, before: amountOf(a, turn.language), after: amountOf(b, turn.language),
    difference: amountOf(Math.round(Math.abs(b - a) * 100) / 100, turn.language), percent: a ? (Math.abs(b - a) / a * 100).toFixed(1) : '0', direction: say(turn, b >= a ? W.MONEY.more : W.MONEY.less),
  };
  return { lines: [say(turn, stage === 'actual' ? W.MONEY.changeSpent : W.MONEY.change, values)], figures: [from, to] };
}

// The figures that answer { stage, compare } for a subject and year, with what must be said about them.
function figuresFor(turn, subject, { stage, compare }, year) {
  if (compare) return comparison(turn, subject, stage, year);
  const scheme = !latest(subject, 'budget') && !latest(subject, 'actual'); // pensions, gas and farm loans
  if (scheme) {
    const figures = ['released', 'paid', 'lent'].map((s) => latest(subject, s)).filter(Boolean);
    return { lines: [districtLine(turn, subject, figures, W.DISTRICT[subject.id])], figures };
  }
  const budget = moneyFor(subject, 'budget', year ?? I.currentYear()) ?? (year ? null : latest(subject, 'budget'));
  const actual = year ? moneyFor(subject, 'actual', year) : latest(subject, 'actual');
  if (stage === 'budget') {
    if (budget) return { lines: [sentence(turn, subject, budget)], figures: [budget] };
    const nearest = latest(subject, 'budget');
    return { lines: [say(turn, W.MONEY.noYear, { year }), nearest && sentence(turn, subject, nearest)], figures: [nearest].filter(Boolean) };
  }
  const known = actual ?? latest(subject, 'actual', { until: year ?? '9999' }) ?? latest(subject, 'actual');
  if (stage === 'released') {
    const figures = [moneyFor(subject, 'budget', year ?? I.currentYear()) ?? latest(subject, 'budget'), known].filter(Boolean);
    return { lines: [say(turn, W.MONEY.noRelease, { name: subject.name[W.sayIn(turn.language)] }), ...figures.map((f) => sentence(turn, subject, f))], figures, missing: ['release record'] };
  }
  if (actual) return { lines: [sentence(turn, subject, actual)], figures: [actual] };
  const revised = year && moneyFor(subject, 'revised', year);
  const figures = [known, revised].filter(Boolean);
  if (!figures.length) return { lines: [say(turn, W.MONEY.noAccounts, { year: year ?? I.currentYear() }), budget && sentence(turn, subject, budget)], figures: [budget].filter(Boolean), missing: ['final accounts'] };
  return { lines: [year && say(turn, W.MONEY.noAccounts, { year }), revised && sentence(turn, subject, revised), known && sentence(turn, subject, known)], figures, missing: ['final accounts'] };
}

const goalName = { budget: 'allocation', released: 'release', actual: 'spending' };

function moneyReply(turn, subject, intent, year) {
  const answer = figuresFor(turn, subject, intent, year);
  if (!answer) return null;
  const { lines, figures, missing = [] } = answer;
  const unsure = [say(turn, W.UNSURE.wholeState), figures.some((f) => f.stage === 'budget') && say(turn, W.UNSURE.plan), figures.some((f) => f.stage === 'actual') && say(turn, W.UNSURE.net), figures.some((f) => f.parts[0].until) && say(turn, W.UNSURE.partYear)].filter(Boolean);
  return reply(turn, {
    lines, evidence: evidenceFor(...figures), figures: figures.map(figureCard(turn, subject)), missing, uncertainty: unsure, subject: subject.id,
    intent: { goal: intent.compare ? 'comparison' : goalName[intent.stage], subject: subject.id, department: subject.department, period: figures.at(-1)?.year ?? year, geography: 'Andhra Pradesh' },
    nextAction: say(turn, W.NEXT.works, { office: office(turn, subject.department) }), nextOffice: subject.department,
  });
}

const people = (n) => n?.toLocaleString('en-IN');
function districtLine(turn, subject, figures, sentenceFor) {
  const by = Object.fromEntries(figures.map((f) => [f.stage, f]));
  const any = figures[0];
  return say(turn, sentenceFor, {
    year: any.year, until: any.parts[0].until ?? '', released: by.released && amountOf(by.released.crore, turn.language), paid: by.paid && amountOf(by.paid.crore, turn.language),
    lent: by.lent && amountOf(by.lent.crore, turn.language), people: people(by.paid?.parts[0].people),
  });
}

function districtReply(turn, district, subject, intent) {
  const own = subject && ['pension', 'gas', 'farmLoans'].includes(subject.id);
  const held = districtMoney(district).filter((x) => !own || x.subject.id === subject.id);
  const groups = [...new Set(held.map((x) => x.subject))].map((s) => ({ s, figures: held.filter((x) => x.subject === s).map((x) => x.found) }));
  const state = subject && !own ? figuresFor(turn, subject, { ...intent, compare: false }, null) : null;
  const memo = documentById(W.DISTRICT_MEMO);
  const memoPassage = memo && passageWith('District- wise distribution of the BE', [{ doc: memo, page: 1, text: memo.pages[0].text }]);
  const code = subject?.department ?? 'FIN';
  const shown = turn.phone ? groups.slice(0, 1) : groups;
  return reply(turn, {
    lines: [
      !own && say(turn, W.DISTRICT.notSplit), ...(state?.lines ?? []),
      say(turn, W.DISTRICT.have, { district: districtName(district, turn.language) }), ...shown.map(({ s, figures }) => districtLine(turn, s, figures, W.DISTRICT[s.id])),
      !own && memoPassage && !turn.phone && say(turn, W.DISTRICT.memo),
    ],
    evidence: [...evidenceFor(...held.map((x) => x.found)), ...evidenceFor(...(state?.figures ?? [])), ...(memoPassage && !own ? [{ passage: memoPassage, quote: 'District- wise distribution of the BE 2026–27' }] : [])],
    figures: [...held.map((x) => figureCard(turn, x.subject)(x.found)), ...(state?.figures ?? []).map(figureCard(turn, subject))],
    officeCode: code, missing: own ? [] : ['district share of the budget'], uncertainty: [say(turn, W.UNSURE.partYear), state && say(turn, W.UNSURE.wholeState)].filter(Boolean), subject: subject?.id ?? null,
    intent: { goal: goalName[intent.stage], subject: subject?.id ?? null, department: code, period: held[0]?.found.year ?? null, geography: `${district} district` },
    nextAction: say(turn, W.NEXT.works, { office: office(turn, code) }),
  });
}

const VILLAGE = words(`villages?\\b(?! and ward)|gram\\b|(?:maa|mana|ma|our) (?:oo?ru|oori)\\w*|oo?r(?:u|i|iki|uki)\\b|gaon|gaanv|${HOME}`, "గ్రామానికి|గ్రామం(?! మరియు)|మా గ్రామ|ఊరికి|ఊరి|ఊరు|ఊళ్|గ్రామపంచాయ|गाँव|गांव");
const DISTRICT = words('districts?\\b|jill?a\\w*|zill?a\\w*', 'జిల్లా|ज़िल|जिल');
// Words that show the state's money is meant, not our village's works.
const STATE = words('state|andhra|\\bap\\b|government|govt|departments?|allo+cat\\w*|crores?|budget|ministry|across|20\\d\\d', 'రాష్ట్ర|ప్రభుత్వ|శాఖ|కేటాయి|కోట్ల|బడ్జెట్|20\\d\\d|राज्य|सरकार|विभाग|आवंट|करोड़|बजट');
const has = (pattern, text) => pattern.test(text.normalize('NFC'));

// The money question this message follows: "and for schools?", "Guntur", "I meant colleges".
function earlierMoney(turn) {
  for (const q of [...turn.asked].reverse()) {
    const intent = I.moneyIntent(q);
    if (intent) return { intent, subject: subjectOf(q), year: I.periodAsked(q), village: has(VILLAGE, q) };
  }
  return null;
}
// The memory is as new as the last reply, or comes from the report the citizen has open.
const subjectBefore = (turn) => subjectById(turn.memory.subject) ?? [...turn.asked].reverse().map(subjectOf).find(Boolean) ?? null;

function moneyAnswer(turn, open) {
  const { trace } = turn;
  const clean = I.spelled(turn.clean);
  const own = I.moneyIntent(clean) ?? (subjectOf(clean) ? I.shortMoneyIntent(clean) ?? (districtOf(clean) && I.asksHowMuch(clean) ? { goal: 'allocation', stage: 'budget', compare: false } : null) : null);
  const before = earlierMoney(turn);
  const short = clean.split(/\s+/).length <= 8;
  const answering = ['subject', 'district', 'village'].includes(open);
  const intent = own ?? (before && short && (answering || subjectOf(clean) || districtOf(clean)) && !asksSomethingElse(clean) ? before.intent : null);
  if (!intent || isOwnCase(clean) || (turn.elsewhere && open !== 'village' && !districtOf(clean) && subjectOf(clean)?.id !== 'polavaram')) return null;

  const named = subjectOf(clean);
  const inVillage = has(VILLAGE, clean) || (open === 'village' && !named);
  if (inVillage) return villageMoney(turn, open, named);
  const ofVillage = own && !districtOf(clean) && !has(DISTRICT, clean) && !has(STATE, clean) && sectorAnswer(turn.clean, turn.language, allRecords);
  if (ofVillage) {
    // No place is named, so our village's works are given first and the state's figure after them.
    trace.alsoState = named && { subject: named, intent: own, year: I.periodAsked(clean) };
    return null;
  }
  if (otherVillage(clean) && !named && !districtOf(clean)) return null;

  // A named subject is a new question, so an earlier year is kept only when a detail was corrected.
  const year = I.periodAsked(clean) ?? (own ? null : before?.year) ?? null;
  const subject = named ?? (own && !intent.compare && !before ? null : before?.subject ?? subjectBefore(turn));
  const district = districtOf(clean) ?? (has(DISTRICT, clean) ? turn.memory.district ?? null : null);
  if (district) return districtReply(turn, district, subject, intent);
  if (has(DISTRICT, clean)) return ask(turn, 'district', { lines: [say(turn, W.DISTRICT.notSplit)], intent: { goal: goalName[intent.stage], subject: subject?.id ?? null, geography: 'district', period: year } });
  // In "last year ... since", the year is the one compared with.
  if (subject) return moneyReply(turn, subject, intent, intent.compare && year === I.yearBefore(I.currentYear()) ? null : year);

  // Something is named that no budget line covers, such as a bridge. The records are asked next.
  if (!I.namesNothing(clean)) return null;
  const whole = subjectById('state');
  const { lines, figures, missing = [] } = figuresFor(turn, whole, intent.stage === 'released' ? { stage: 'actual' } : intent, intent.compare ? null : year);
  trace.subject = null;
  return ask(turn, 'subject', { lines, evidence: evidenceFor(...figures), figures: figures.map(figureCard(turn, whole)), uncertainty: missing, intent: { goal: intent.compare ? 'comparison' : goalName[intent.stage], subject: null, period: figures.at(-1)?.year ?? null, geography: 'Andhra Pradesh' } });
}

const asksSomethingElse = (q) => I.asksWhichSchemes(q) || I.asksWhatIsMissing(q) || I.asksWhichOffice(q) || I.asksForPage(q) || I.asksToApply(q) || I.AUDIT.test(q);

function villageMoney(turn, open, named) {
  const { clean, language, base, trace } = turn;
  if (otherVillage(clean) && open === 'village') {
    const at = OFFICES.panchayatSecretary;
    Object.assign(trace, { code: 'PRR', reason: 'otherVillage', intent: { goal: 'allocation', subject: null, geography: 'another village', period: null } });
    return respond({ ...base, status: 'no_evidence', reply: OTHER_VILLAGE[language].replace('{office}', officeName(at, language)), office: at });
  }
  if (open === 'village' && has(words(HOME, HOME), clean)) {
    const total = sectorAnswer('total money of our village', language, allRecords);
    if (total) {
      trace.intent = { goal: 'allocation', subject: null, geography: 'village', period: null };
      return respond({ ...base, status: 'answered', ...total });
    }
  }
  if (named || sectorAnswer(clean, language, allRecords) || otherVillage(clean) || !I.namesNothing(clean.normalize('NFC').replace(new RegExp(VILLAGE, 'gi'), ' ').replace(/(?<=\s)[కుికి]+(?=\s)/g, ' '))) return null; // answered from the village's records
  return ask(turn, 'village', { intent: { goal: 'allocation', subject: null, geography: 'village', period: null } });
}

// ---- audits ----
let auditIndex;
const audits = () => (auditIndex ??= buildIndex(allDocuments.filter((d) => d.family === 'audit' && !heldBack(d))));
const AUDIT_WORDS = /\b(?:audits?|cag|reports?|say|says|said|finding|findings|observation|about|mean|means|money|missing|steal|stole)\b|ఆడిట్\S*|కాగ్|ऑडिट|रिपोर्ट|రిపోర్ట్\S*/gi;
function auditNamed(question) {
  const about = question.replace(AUDIT_WORDS, ' ');
  const [best] = findPassages(about, { index: audits(), limit: 1 });
  return best && best.share >= 0.75 ? best : null;
}
const shortName = (title) => title.match(/^Report (?:No\.? ?)?\d+ of \d{4}/i)?.[0] ?? title;
const aboutOf = (title) => title.match(/ on (?!behalf)(.+?)(?: pertaining| for the (?:year|period)| Government of|$)/i)?.[1] ?? title.replace(/^Report (?:No\.? ?)?\d+ of \d{4}\s*[–-]?\s*/i, '').replace(/ (?:pertaining|for the year).*$/i, '');

function auditReply(turn, open) {
  const { clean } = turn;
  if (!(I.AUDIT.test(clean.normalize('NFC')) || open === 'audit')) return null;
  const passage = auditNamed(clean);
  const stolen = I.asksIfStolen(clean) || (open === 'audit' && turn.asked.some(I.asksIfStolen));
  const term = explainTerm(turn, { among: 'audit' });
  if (passage) {
    const { doc } = passage;
    return reply(turn, {
      lines: [say(turn, W.SAY.auditReport, { report: shortName(doc.title), about: aboutOf(doc.title), date: doc.publishedOn ?? '-' }), say(turn, W.SAY.auditMeaning), stolen && say(turn, W.SAY.auditCourt), say(turn, W.SAY.auditScope)],
      evidence: [{ passage, quote: passage.text.slice(0, 280) }], missing: ['each finding'], uncertainty: [say(turn, W.UNSURE.findings)],
      intent: { goal: 'audit', subject: aboutOf(doc.title), period: doc.period ?? null, geography: 'Andhra Pradesh', department: doc.department }, nextAction: say(turn, W.NEXT.source),
    });
  }
  // The meaning first, on the word of an audit report itself, then which one it is about.
  const general = audits().passages.find((p) => /audit findings are expected to enable/i.test(p.text)) ?? audits().passages[0];
  return ask(turn, 'audit', {
    lines: [term ?? say(turn, W.SAY.auditMeaning), stolen && say(turn, W.SAY.auditCourt)],
    evidence: general ? [{ passage: general, quote: general.text.match(/The audit findings are expected[^.]*\./)?.[0] ?? general.text.slice(0, 200) }] : [],
    uncertainty: [say(turn, W.UNSURE.findings)], intent: { goal: 'audit', subject: null, period: null, geography: null },
  });
}

// ---- the other goals ----
function traceReply(turn) {
  if (!I.asksWhereMoneyWent(turn.clean) || I.AUDIT.test(turn.clean)) return null;
  return reply(turn, {
    lines: [say(turn, W.SAY.trace)], mode: 'answer_and_route', missing: ['release record', 'spending record'], uncertainty: [],
    letter: turn.phone ? null : rtiRequest(turn.clean, say(turn, W.SAY.sanctioningOffice), turn.language),
    intent: { goal: 'trace money', subject: null, period: null, geography: null }, nextAction: say(turn, W.NEXT.rti),
  });
}

function pensionReply(turn, open) {
  const { clean } = turn;
  if (!(I.pensionTrouble(clean) || open === 'pension') || turn.matters.some((code) => !['PRR', 'FIN', 'LAE'].includes(code))) return null;
  const kind = I.pensionKind(clean) ?? (open === 'pension' ? null : I.pensionKind(turn.lastAsked));
  if (!kind) return open === 'pension' ? null : ask(turn, 'pension', { intent: { goal: 'status', subject: 'pension', period: null, geography: null } });
  const code = kind === 'job' ? 'FIN' : 'PRR';
  return reply(turn, {
    lines: [say(turn, W.SAY.pensionPersonal), say(turn, W.SAY.pensionOffice, { office: office(turn, code) })],
    status: 'no_evidence', officeCode: code, missing: ['the person\'s own record'], uncertainty: [],
    intent: { goal: 'status', subject: `${kind} pension`, department: code, period: null, geography: null },
  });
}

function waterAndBillReply(turn) {
  const { clean } = turn;
  if (!(I.dirtyWater(clean) && I.mentionsBill(clean))) return null;
  const power = I.mentionsPower(clean);
  const local = turn.settled.area === 'urban' ? 'MAU' : turn.settled.area === 'rural' ? 'PRR' : null;
  const lines = [say(turn, W.SAY.waterAndBill, { bill: say(turn, power ? W.SAY.powerBill : W.SAY.eitherBill) })];
  const intents = [
    { goal: 'action', subject: 'water quality', department: local, mode: local ? 'route' : 'clarify' },
    { goal: 'action', subject: 'bill', department: power ? 'ENE' : local, mode: power || local ? 'route' : 'clarify' },
  ];
  if (!local) return ask(turn, 'waterPlace', { lines, intents, intent: intents[0] });
  return reply(turn, { lines, intents, intent: intents[0], status: 'no_evidence', officeCode: local, secondary: ['ENE'], secondaryReasons: { ENE: 'electricity bill' } });
}

function outputReply(turn) {
  if (!I.outputButLess(turn.clean)) return null;
  const survey = allDocuments.find((d) => d.family === 'survey' && !heldBack(d));
  const page = survey?.pages.find((p) => /12\.94% increase from 143\.31/.test(p.text.replace(/\s+/g, ' ')));
  if (!page) return null; // the sentence quotes this page, so it is said only while we hold it
  return reply(turn, {
    lines: [say(turn, W.SAY.output), say(turn, W.SAY.outputAsk, { office: office(turn, 'AGC') })],
    evidence: [{ passage: { doc: survey, page: page.page, text: page.text }, quote: 'Food grain production is estimated at 161.86 lakh tonnes, a 12.94% increase from 143.31 lakh tonnes in the previous year.' }],
    officeCode: 'AGC', missing: ['farm income', 'local market price'], uncertainty: [say(turn, W.UNSURE.estimate)],
    intent: { goal: 'explain', subject: 'farm output and income', department: 'AGC', period: '2024-25', geography: 'Andhra Pradesh' },
  });
}

function schemesReply(turn, open) {
  const { clean } = turn;
  const asks = I.asksWhichSchemes(clean);
  if (!asks && open !== 'need') return null;
  const need = NEEDS.find((n) => n.pattern.test(clean.normalize('NFC')));
  if (!need) return ask(turn, 'need', { lines: [open === 'need' && say(turn, W.SAY.noScheme)], intent: { goal: 'eligibility', subject: null, period: null, geography: null } });
  const L = W.sayIn(turn.language);
  const held = need.schemes.flatMap((s) => {
    const doc = documentById(s.doc);
    const passage = doc && passageWith(s.quote, doc.pages.map((p) => ({ doc, page: p.page, text: p.text })));
    return passage ? [{ s, passage }] : [];
  });
  if (!held.length) return null;
  return reply(turn, {
    lines: [say(turn, W.SAY.schemes, { need: need.name[L], list: inWords(held.map(({ s }) => `${s.name}, ${s.about[L]}`)) })],
    evidence: held.map(({ s, passage }) => ({ passage, quote: s.quote })), officeCode: held[0].s.department,
    secondary: [...new Set(held.map(({ s }) => s.department))].slice(1), secondaryReasons: Object.fromEntries(held.slice(1).map(({ s }) => [s.department, s.name])),
    missing: ['whether this person qualifies'], uncertainty: [say(turn, W.UNSURE.eligibility)],
    intent: { goal: 'eligibility', subject: need.id, department: held[0].s.department, period: null, geography: null },
  });
}

const SCHOLARSHIP = BOUNDARIES.find((b) => b.id === 'scholarship');
const CAN_GET = words('can (?:my|i|we|he|she|our)\\b|will (?:my|i|he|she)\\b|eligible|vastunda|vasthunda|milega|milegi', 'వస్తుందా|వర్తిస్తుందా|అర్హత|मिलेगी|मिल सकती|पात्र');
function scholarshipReply(turn) {
  const q = turn.clean.normalize('NFC');
  if (!SCHOLARSHIP.topic.test(q) || !CAN_GET.test(q) || SCHOLARSHIP.options.some((o) => o.code !== 'EHE' && o.code !== 'ESE' && o.when?.test(q))) return null;
  turn.trace.boundary = 'scholarship';
  return reply(turn, {
    lines: [say(turn, W.SAY.scholarship), SCHOLARSHIP.ask[turn.language]], clarify: 'scholarship', missing: ['kind of scholarship'], uncertainty: [say(turn, W.UNSURE.eligibility)],
    intent: { goal: 'eligibility', subject: 'scholarship', department: null, period: null, geography: null }, nextAction: say(turn, W.NEXT.answer),
  });
}

function missingReply(turn) {
  if (!I.asksWhatIsMissing(turn.clean)) return null;
  const subject = subjectBefore(turn);
  const actual = latest(subject ?? subjectById('state'), 'actual') ?? latest(subjectById('state'), 'actual');
  const name = subject?.name[W.sayIn(turn.language)];
  return reply(turn, {
    lines: [subject ? say(turn, W.SAY.missingFor, { name, actual: actual.year }) : say(turn, W.SAY.missing, { actual: actual.year }), subject && say(turn, W.NEXT.works, { office: office(turn, subject.department) })],
    evidence: evidenceFor(actual), officeCode: subject?.department ?? null, subject: subject?.id ?? null, missing: ['final accounts', 'district or village split', 'release record'],
    intent: { goal: 'gaps', subject: subject?.id ?? null, department: subject?.department ?? null, period: null, geography: null }, nextAction: say(turn, W.NEXT.rti), uncertainty: [],
  });
}

// Which office: the matter being talked about settles it, or one question does.
function whichOfficeReply(turn, open) {
  const { clean, memory } = turn;
  if (!I.asksWhichOffice(clean) || turn.settled.code || turn.matters.length || !(I.namesNothing(clean) || subjectOf(clean))) return null;
  const subject = subjectOf(clean) ?? subjectBefore(turn);
  const code = subject?.department ?? memory.departmentCode;
  if (!code) return open === 'matter' ? null : ask(turn, 'matter', { intent: { goal: 'find office', subject: null, period: null, geography: null } });
  return reply(turn, {
    lines: [say(turn, W.NEXT.works, { office: office(turn, code) }), say(turn, W.NEXT.rti)], officeCode: code, subject: subject?.id ?? null, missing: [], uncertainty: [],
    intent: { goal: 'find office', subject: subject?.id ?? null, department: code, period: null, geography: null }, nextAction: say(turn, W.NEXT.works, { office: office(turn, code) }),
  });
}

function applyReply(turn) {
  if (!I.asksToApply(turn.clean)) return null;
  const { settled, memory } = turn;
  const code = settled.code ?? memory.departmentCode;
  if (!code) return ask(turn, 'apply', { lines: [say(turn, W.SAY.notApplied)], intent: { goal: 'application', subject: null, period: null, geography: null } });
  return reply(turn, {
    lines: [say(turn, W.SAY.notApplied), say(turn, W.SAY.applyAt, { office: office(turn, code) })], officeCode: code, missing: [], uncertainty: [],
    intent: { goal: 'application', subject: null, department: code, period: null, geography: null },
  });
}

function ordersReply(turn, open) {
  const { clean } = turn;
  const numbers = [...new Set(I.orderNumbers(clean))];
  if (!(I.asksAboutOldOrder(clean) || (open === 'orders' && numbers.length))) return null;
  const intent = { goal: 'compare orders', subject: numbers.map((n) => `G.O. ${n}`).join(', ') || null, period: null, geography: null };
  if (!numbers.length) return ask(turn, 'orders', { lines: [say(turn, W.SAY.orders)], intent });
  const held = numbers.map((number) => {
    const exact = new RegExp(`g\\.? ?o\\.? ?(?:ms|rt)?\\.? ?no\\.? ?${number}(?!\\d)`, 'i');
    for (const doc of allDocuments) for (const p of heldBack(doc) ? [] : doc.pages) if (exact.test(p.text)) return { number, passage: { doc, page: p.page, text: p.text }, quote: p.text.slice(Math.max(0, p.text.search(exact) - 60), p.text.search(exact) + 160) };
    return { number };
  });
  const found = held.filter((h) => h.passage);
  const code = found[0]?.passage.doc.department ?? turn.settled.code ?? 'GAD';
  return reply(turn, {
    lines: [say(turn, W.SAY.orders), ...held.map((h) => say(turn, h.passage ? W.SAY.orderHeld : W.SAY.orderNotHeld, { number: h.number, date: h.passage?.doc.publishedOn ?? '-' })), say(turn, W.SAY.orderOffice, { office: office(turn, departmentOffice(code) ? code : 'GAD') })],
    evidence: found, officeCode: departmentOffice(code) ? code : 'GAD', missing: ['which order applies'], uncertainty: [], intent,
  });
}

// "Show me the page and explain it in Telugu": the last answer again, with its page, in that language.
function pageReply(turn) {
  if (!I.asksForPage(turn.clean) || subjectOf(turn.clean)) return null;
  const before = earlierMoney(turn);
  const subject = before?.subject ?? subjectById(turn.memory.subject);
  if (subject) {
    const intent = before?.intent ?? { stage: 'budget', compare: false };
    const again = moneyReply(turn, subject, intent, before?.year ?? null);
    const [first] = again?.sources ?? [];
    if (first) return { ...again, reply: `${say(turn, W.SAY.page, { title: first.title })} ${again.reply}` };
  }
  const [id, page] = (turn.memory.evidence ?? '').split('#');
  const doc = documentById(id);
  const held = doc?.pages.find((p) => p.page === Number(page));
  if (!held) return ask(turn, 'report', { intent: { goal: 'evidence', subject: null, period: null, geography: null } });
  turn.trace.explain = { doc, page: held };
  return null; // the report's own explanation (report.js)
}

export function citizenReply(turn) {
  if (turn.connecting) return null;
  const open = openQuestion(turn);
  return (
    pageReply(turn) ?? termReply(turn) ?? applyReply(turn) ?? waterAndBillReply(turn) ?? pensionReply(turn, open) ?? traceReply(turn) ?? auditReply(turn, open) ??
    ordersReply(turn, open) ?? outputReply(turn) ?? schemesReply(turn, open) ?? scholarshipReply(turn) ?? missingReply(turn) ?? moneyAnswer(turn, open) ?? whichOfficeReply(turn, open)
  );
}

const THIS_ONE = words('this|that|these|ee\\b', '(?:^| )ఈ |(?:^| )ఆ |इस |यह ');
function termReply(turn) {
  const found = explainTerm(turn);
  // "This finding" is one we have not been shown, so auditReply explains and asks which it is.
  if (!found || (found.id === 'auditObservation' && THIS_ONE.test(turn.clean.normalize('NFC')))) return null;
  return reply(turn, { lines: [found.text], evidence: found.evidence, intent: { goal: 'meaning', subject: found.id, period: null, geography: null }, missing: [], uncertainty: [], nextAction: '' });
}

// The state's figure after the figures of our village, when no place was named.
export function withStateFigure(turn, r) {
  const { alsoState } = turn.trace;
  if (!alsoState || turn.phone || r.status !== 'answered' || !r.sources.length) return r;
  const { subject, intent, year } = alsoState;
  const { lines, figures } = figuresFor(turn, subject, intent, year);
  if (!figures.length) return r;
  const evidence = evidenceFor(...figures);
  turn.trace.moreEvidence = evidence;
  Object.assign(turn.trace, { figures: figures.map(figureCard(turn, subject)), subject: subject.id, intent: { goal: goalName[intent.stage], subject: subject.id, department: subject.department, period: figures.at(-1).year, geography: 'village and state' } });
  return { ...r, reply: [r.reply.replace(FOLLOW_UP[turn.language], '').trim(), ...lines, r.reply.includes(FOLLOW_UP[turn.language]) && FOLLOW_UP[turn.language]].filter(Boolean).join(' '), sources: [...r.sources, ...evidence.map((e) => sourceOf(e.passage))] };
}

// No paper, no department and no village: one question finds the office. Asked once only.
export function askMatter(turn) {
  if (openQuestion(turn) === 'matter') return null;
  return ask(turn, 'matter', { lines: [say(turn, W.SAY.nothingFound)], intent: { goal: 'information', subject: null, period: null, geography: null }, uncertainty: [say(turn, W.SAY.nothingFound)] });
}

// Public money for a department the AI picked, when the words did not name it (ai.js).
export function moneyForDepartment(turn, code) {
  const intent = I.moneyIntent(turn.clean);
  const subject = subjectOfDepartment(code);
  return intent && subject && !has(VILLAGE, turn.clean) ? moneyReply(turn, subject, intent, I.periodAsked(turn.clean)) : null;
}
