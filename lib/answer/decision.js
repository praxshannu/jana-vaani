// The structured decision sent with every reply: answer, route, clarify, or answer and route, with
// the department, the evidence and what is missing. Code fills it in; the AI never does.
import * as C from '../constants.js';
import { departmentOffice } from '../departments.js';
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
  if (trace.clarify) return 'clarify';
  if (trace.fixed) return trace.fixed === 'emergency' ? 'route' : 'answer';
  if (r.status === 'no_evidence') return 'route';
  return r.office ? 'answer_and_route' : 'answer';
}

function missingFrom({ trace, settled }, mode, evidence) {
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
  const site = ROUTING.sites[code];
  if (site) steps.push({ text: C.STEPS.website[language].replace('{name}', site.name), url: site.url });
  if (code === 'RTG' && COMPLAINT_STATUS.test(clean)) steps.push({ text: C.STEPS.status[language], url: ROUTING.sites.RTG.url });
  else if (mode === 'route') steps.push({ text: C.STEPS.complaint[language], url: null });
  return steps;
}

// The reply with its decision, and the second department named when the message has two matters.
export function withDecision(turn, r) {
  const { trace, settled, matters, language } = turn;
  const mode = modeOf(turn, r);
  const routed = r.office && !trace.fixed;
  const code = routed ? trace.code ?? (trace.panchayat ? 'PRR' : null) : trace.code ?? null;
  const secondary = routed || trace.code ? unique([...(trace.secondary ?? []), ...matters, ...(settled.code === code ? settled.also : [])]).filter((c) => c !== code).slice(0, 2) : [];
  const evidence = [...(trace.passages ?? []).map(({ passage, quote }) => fromDocument(passage, quote)), ...(trace.passages ? [] : r.sources.map(fromSource))];
  const sure = evidence.length ? (trace.conflict || trace.stale ? 'medium' : 'high') : routeConfidence(turn, code);
  const named = secondary.map((c) => departmentOffice(c)[language === 'tenglish' ? 'en' : language]);
  const reply = routed && named.length && trace.reason !== 'unclearTwice' ? `${r.reply} ${C.ALSO[language].replace('{departments}', named.join(', '))}` : r.reply;

  const decision = {
    mode,
    departmentCode: code,
    secondary,
    confidence: mode === 'clarify' ? 'low' : trace.fixed ? 'high' : sure,
    reason: trace.fixed ?? trace.reason ?? (evidence.length ? 'evidence' : 'noRecord'),
    changedFrom: trace.changedFrom ?? null,
    evidence,
    missing: missingFrom(turn, mode, evidence),
    nextSteps: nextSteps(turn, r, mode, code),
  };
  return { ...r, reply, decision: { ...decision, memory: nextMemory(turn, decision) } };
}
