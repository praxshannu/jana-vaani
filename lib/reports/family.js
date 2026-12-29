// What sort of official paper a document is, and the period it covers. Read from its own title, so a
// new report needs no list. The family decides how a report is explained (lib/reports/view.js).

/** @type {[string, RegExp][]} */
const FAMILIES = [
  ['audit', /\baudit report|comptroller|\bCAG\b|audit of/i],
  ['survey', /socio.?economic survey|health survey|\bNFHS\b|factsheet|household survey/i],
  ['order', /\bmemo\b|circular|\bg\.? ?o\.? ?(?:ms|rt)\b|government order|guidelines?$|notification|amendments?\b/i],
  ['budget', /\bbudget\b|demands? for grants|financial statement|appropriation|annual fiscal/i],
  ['annual', /annual (?:adm\w* )?report/i],
  ['statistics', /economic report|statistic|season and crop|bulletin|census|index numbers|crop condition|at a glance/i],
  ['law', /\bact\b(?!iv)|\brules,? \d{4}/i],
  ['charter', /charter/i],
  ['scheme', /scheme|yojana|pension|guideline|aids for|subsidy|swaraj|vishwakarma|legal aid|legal heir(?!.*certificate)/i],
  ['service', /certificate|licen[cs]e|how to|\bfaq|questions and answers|register|registration|fees?\b|duty|form\b|service|complaint|grievance|documents|application/i],
];
const BY_KIND = { budget: 'budget', audit: 'audit', statistics: 'statistics', order: 'order', guideline: 'scheme', charter: 'charter', faq: 'service', form: 'service', service: 'service' };
export const FAMILY_NAMES = [...FAMILIES.map(([name]) => name), 'office'];

/** @param {{ title: string, kind?: string | null, kinds?: string[] }} doc @returns {string} */
export function familyOf({ title, kind = null, kinds = [] }) {
  for (const [name, pattern] of FAMILIES) if (pattern.test(title)) return name;
  // A budget volume is titled with the department's name alone, so its source says what it is.
  if (kinds.includes('budget')) return 'budget';
  if (kinds.includes('audit')) return 'audit';
  return BY_KIND[kind] ?? 'office';
}

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const year = (from) => `${from}-${String((from + 1) % 100).padStart(2, '0')}`;

// "2026-27" for a financial year, "November 2026" for a month, or null when the title gives neither.
/** @param {{ title: string }} doc @returns {string | null} */
export function periodOf({ title }) {
  const t = title.replace(/[\u2010-\u2015]/g, '-');
  const ended = t.match(/(?:year|period) ended (?:on )?(?:\d{1,2}(?:st)? )?March,? (\d{4})/i);
  if (ended) return year(Number(ended[1]) - 1);
  for (const [, from, to] of t.matchAll(/(?<!\d)(20\d{2})\s?[- /]\s?(20\d{2}|\d{2})(?!\d)/g)) {
    if (Number(to.slice(-2)) === (Number(from) + 1) % 100) return year(Number(from));
  }
  const month = t.match(new RegExp(`\\b(${MONTHS.map((m) => m.slice(0, 3)).join('|')})[a-z]*[ ,-]+(20\\d{2})\\b`, 'i'));
  return month ? `${MONTHS.find((m) => m.slice(0, 3).toLowerCase() === month[1].toLowerCase())} ${month[2]}` : null;
}

// The financial year in an address such as ".../Budget26-27/Volume-VI.pdf", for a file whose link does not say it.
export function periodInAddress(url) {
  const m = decodeURIComponent(url).match(/(?<!\d)(?:20)?(\d{2})-(\d{2})(?=\/)/);
  return m && Number(m[2]) === (Number(m[1]) + 1) % 100 ? year(2000 + Number(m[1])) : null;
}
