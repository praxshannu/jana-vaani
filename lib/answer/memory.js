// What the conversation has already told us. The backend keeps nothing: the page sends back the
// small memory it was given, so a place named ten messages ago still counts.
import { DEPARTMENT_CODES } from '../departments.js';
import { SUBJECTS } from '../reports/money.js';
import { DISTRICT_NAMES } from '../router/area.js';
import { redact } from '../text.js';

// Only values we could have sent ourselves are taken back.
export function readMemory(given) {
  const m = given && typeof given === 'object' ? given : {};
  return {
    area: ['rural', 'urban'].includes(m.area) ? m.area : null,
    district: DISTRICT_NAMES.includes(m.district) ? m.district : null,
    departmentCode: DEPARTMENT_CODES.includes(m.departmentCode) ? m.departmentCode : null,
    // The money subject and the page shown last, so "what changed?" and "show me the page" have something to mean.
    subject: SUBJECTS.some((s) => s.id === m.subject) ? m.subject : null,
    evidence: typeof m.evidence === 'string' && /^[\w-]{1,80}#\d{1,4}$/.test(m.evidence) ? m.evidence : null,
    topic: typeof m.topic === 'string' ? redact(m.topic.slice(0, 1000)).slice(0, 300) : null,
  };
}

export function nextMemory(turn, decision) {
  const { settled, memory, clean } = turn;
  const code = decision.departmentCode;
  return {
    area: settled.area,
    district: settled.district,
    departmentCode: code ?? decision.intent?.department ?? memory.departmentCode,
    subject: decision.subject ?? memory.subject,
    evidence: decision.evidence[0]?.page && decision.evidence[0].id ? `${decision.evidence[0].id}#${decision.evidence[0].page}` : memory.evidence,
    // The matter being talked about. "Yes", "in the city" and a greeting leave it as it was.
    topic: settled.followUp || !(settled.boundary || code) ? memory.topic ?? (settled.followUp ? settled.about.slice(0, 300) : null) : clean.slice(0, 300),
  };
}
