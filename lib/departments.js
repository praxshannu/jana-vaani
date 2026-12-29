// The AP departments in data/departments.json. The AI only picks a code; the wording is code's.
import { readFileSync } from 'node:fs';

const { departments, grievance } = JSON.parse(readFileSync(new URL('../data/departments.json', import.meta.url), 'utf8'));
const byCode = new Map(departments.map((d) => [d.code, d]));

export const DEPARTMENTS = departments;
export const DEPARTMENT_CODES = [...byCode.keys()];
export const DEPARTMENT_LIST = departments.map((d) => `${d.code}: ${d.name}: ${d.handles}`).join('\n');
export const HELPLINE_PHONE = grievance.phone;

// Generic on purpose: a paper the person already has is never a guessed rule.
const CARRY = ['any bill, card, receipt or earlier application about this'];
const CARRY_IN = {
  te: ['దీనికి సంబంధించిన బిల్లు, కార్డు, రసీదు లేదా పాత దరఖాస్తు'],
  hi: ['इससे जुड़ा बिल, कार्ड, रसीद या पुराना आवेदन'],
};

// An office in the same shape as constants.OFFICES, or null for "none" or an unknown code.
export function departmentOffice(code) {
  const d = byCode.get(code);
  if (!d) return null;
  return {
    short: { te: d.name_te, en: d.name, hi: d.name, tenglish: d.name },
    en: `the ${d.name} department`,
    te: d.name_te,
    hi: `${d.name} विभाग`,
    carry: CARRY,
    carryIn: CARRY_IN,
    phone: null,
  };
}
