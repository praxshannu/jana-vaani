// What the conversation has already told us. The backend keeps nothing: the page sends back the
// small memory it was given, so a place named ten messages ago still counts.
import { DEPARTMENT_CODES } from '../departments.js';
import { DISTRICT_NAMES } from '../router/area.js';
import { redact } from '../text.js';

// Only values we could have sent ourselves are taken back.
export function readMemory(given) {
  const m = given && typeof given === 'object' ? given : {};
  return {
    area: ['rural', 'urban'].includes(m.area) ? m.area : null,
    district: DISTRICT_NAMES.includes(m.district) ? m.district : null,
    departmentCode: DEPARTMENT_CODES.includes(m.departmentCode) ? m.departmentCode : null,
    topic: typeof m.topic === 'string' ? redact(m.topic.slice(0, 1000)).slice(0, 300) : null,
  };
}

export function nextMemory(turn, decision) {
  const { settled, memory, clean } = turn;
  const code = decision.departmentCode;
  return {
    area: settled.area,
    district: settled.district,
    departmentCode: code ?? memory.departmentCode,
    // The matter being talked about. "Yes", "in the city" and a greeting leave it as it was.
    topic: settled.followUp || !(settled.boundary || code) ? memory.topic ?? (settled.followUp ? settled.about.slice(0, 300) : null) : clean.slice(0, 300),
  };
}
