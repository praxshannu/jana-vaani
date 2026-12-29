// The structured decision sent with every reply: answer, route, clarify, or answer and route, with
// the department, the evidence and what is missing. Code fills it in; the AI never does.
import * as C from '../constants.js';
import { departmentOffice } from '../departments.js';
import { moneyIntent, periodAsked } from '../intent.js';
import { rankDepartments, ROUTING } from '../router/lexicon.js';
import { nextMemory } from './memory.js';

const EXCERPT = 280; // letters

const fromDocument = ({ doc, page, text }, quote) => ({
  type: 'document', id: doc.id, version: doc.version ?? 1, title: doc.title, page, excerpt: (quote || text).slice(0, EXCERPT),
  url: `${doc.url}#page=${page}`, issuer: doc.issuer, department: doc.department, jurisdiction: doc.jurisdiction ?? (doc.kb === 'ap' ? 'Andhra Pradesh' : 'India'),
  publishedOn: doc.publishedOn ?? null, effectiveOn: doc.effectiveOn ?? null, checkedOn: doc.checkedOn,
});
const fromSource = (s) => ({
  type: 'record', id: null, version: null, title: s.title, page: null, excerpt: null, url: s.url, issuer: s.issuer, department: 'PRR', jurisdiction: null,
  publishedOn: null, effectiveOn: null, checkedOn: s.checkedOn,
});

const unique = (codes) => [...new Set(codes.filter((code) => code && departmentOffice(code)))];

// How sure we are of the office: the words settle it, or the AI and the words agree.
function routeConfidence({ settled, clean, trace }, code) {
  if (!code || trace.reason === 'unclearTwice') return 'low';
  if (settled.code === code) return 'high';
  const [top] = rankDepartments(clean);
  if (!top) return 'medium';
  return top.code === code ? (top.score >= 2 ? 'high' : 'medium') : 'low';
}

function modeOf({ trace }, r) {
  if (trace.mode) return trace.mode;
  if (trace.clarify) return 'clarify';
  if (trace.fixed) return trace.fixed === 'emergency' ? 'route' : 'answer';
  if (r.status === 'no_evidence') return 'route';
  return r.office ? 'answer_and_route' : 'answer';
}

function missingFrom({ trace, settled }, mode, evidence) {
  if (trace.missing) return trace.missing;
  if (mode === 'clarify') return [trace.clarify === 'civic' ? 'village or town' : trace.clarify];
  if (trace.fixed) return [];
  const missing = [];
  if (!evidence.length) missing.push('official record');
  if (evidence.length && evidence.every((e) => e.type === 'document' && !e.publishedOn)) missing.push('publication date');
  if (trace.reason === 'unclearTwice') missing.push(settled.boundary);
  if (trace.conflict) missing.push('which figure applies');
  return missing;
}

const COMPLAINT_STATUS = /status|track|స్థితి|స్టేటస్|स्थिति|स्टेटस/i;

function nextSteps(turn, r, mode, code) {
  const { language, clean } = turn;
  if (turn.phone || !r.office || !['route', 'answer_and_route'].includes(mode)) return [];
  const steps = [];
  for (const { title, url } of turn.trace.nearest ?? []) steps.push({ text: C.STEPS.nearest[language].replace('{title}', title), url });
  const site = ROUTING.sites[code];
  if (site) steps.push({ text: C.STEPS.website[language].replace('{name}', site.name), url: site.url });
  if (code === 'RTG' && COMPLAINT_STATUS.test(clean)) steps.push({ text: C.STEPS.status[language], url: ROUTING.sites.RTG.url });
  else if (mode === 'route') steps.push({ text: C.STEPS.complaint[language], url: null });
  return steps;
}

// What the citizen wants, for answers whose step did not say it itself.
const GOALS = { emergency: 'emergency', privacy: 'privacy', sickAnimal: 'emergency', outOfScope: 'none', greeting: 'greeting', connect: 'find office' };
function intentOf({ trace, settled, complaint, ownCase, clean }, r, mode, code) {
  const goal = GOALS[trace.fixed ?? trace.reason] ?? (ownCase ? 'status' : complaint || (mode === 'route' && !moneyIntent(clean)) ? 'action' : moneyIntent(clean)?.goal ?? 'information');
  return { goal, subject: settled.boundary ?? (code ? departmentOffice(code)?.short.en : null) ?? null, department: code, period: periodAsked(clean), geography: settled.district ?? (r.amounts || settled.area === 'rural' ? 'village' : settled.area === 'urban' ? 'town' : null) };
}

const uncertaintyOf = ({ trace, language }, evidence) => [
  trace.stale && C.CHECK_FIRST[language],
  trace.conflict && (C.CONFLICT[language].split('. ').at(-1)),
  !evidence.length && !trace.fixed && !trace.clarify && C.UNVERIFIED[language],
].filter(Boolean);

// The reply with its decision, and the second department named when the message has two matters.
export function withDecision(turn, r) {
  const { trace, settled, matters, language } = turn;
  const mode = modeOf(turn, r);
  const routed = r.office && !trace.fixed;
  const code = routed ? trace.code ?? (trace.panchayat ? 'PRR' : null) : trace.code ?? null;
  const secondary = trace.secondary && trace.reason === 'citizen' ? unique(trace.secondary) : routed || trace.code ? unique([...(trace.secondary ?? []), ...matters, ...(settled.code === code ? settled.also : [])]).filter((c) => c !== code).slice(0, 2) : [];
  const evidence = [...(trace.passages ?? []).map(({ passage, quote }) => fromDocument(passage, quote)), ...(trace.passages ? [] : r.sources.slice(0, r.sources.length - (trace.moreEvidence?.length ?? 0)).map(fromSource)), ...(trace.moreEvidence ?? []).map(({ passage, quote }) => fromDocument(passage, quote))];
  const sure = evidence.length ? (trace.conflict || trace.stale ? 'medium' : 'high') : routeConfidence(turn, code);
  const named = secondary.map((c) => departmentOffice(c)[language === 'tenglish' ? 'en' : language]);
  const reply = routed && named.length && !['unclearTwice', 'citizen'].includes(trace.reason) ? `${r.reply} ${C.ALSO[language].replace('{departments}', named.join(', '))}` : r.reply;

  const missing = missingFrom(turn, mode, evidence);
  const steps = nextSteps(turn, r, mode, code);
  const intent = trace.intent ?? intentOf(turn, r, mode, code);
  const decision = {
    mode,
    intent,
    // One entry for each matter of the message, so a mixed question is never treated as one.
    intents: trace.intents ?? [{ ...intent, mode }, ...secondary.filter(() => trace.reason !== 'citizen').map((c) => ({ goal: 'action', subject: departmentOffice(c).short.en, department: c, period: null, geography: intent.geography, mode: 'route' }))],
    subject: trace.subject ?? null,
    departmentCode: code,
    secondary,
    secondaryReasons: Object.fromEntries(secondary.map((c) => [c, trace.secondaryReasons?.[c] ?? 'another matter in the same message'])),
    confidence: mode === 'clarify' ? 'low' : trace.fixed ? 'high' : sure,
    reason: trace.fixed ?? trace.reason ?? (evidence.length ? 'evidence' : 'noRecord'),
    changedFrom: trace.changedFrom ?? null,
    evidence,
    figures: trace.figures ?? [],
    missing,
    uncertainty: trace.uncertainty ?? uncertaintyOf(turn, evidence),
    nextAction: trace.nextAction ?? steps[0]?.text ?? '',
    nextSteps: steps,
  };
  return { ...r, reply, decision: { ...decision, memory: nextMemory(turn, decision) } };
}
