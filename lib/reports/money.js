// Public money by subject, stage and year, from the official tables (figures.js). It looks figures up
// and adds the lines of one subject together. It never estimates, and never splits a state figure.
import { readFileSync } from 'node:fs';
import { DEPARTMENT_CODES, DEPARTMENTS } from '../departments.js';
import { allDocuments, heldBack } from '../documents.js';
import { words } from '../words.js';
import { moneyFigures } from './figures.js';

const read = (name) => JSON.parse(readFileSync(name, 'utf8'));
const { subjects } = read(new URL('../../data/budget_lines.json', import.meta.url));
/** @type {any[]} */
export const SUBJECTS = subjects.map((s) => ({ ...s, pattern: s.words.latin || s.words.local ? words(s.words.latin, s.words.local) : null }));
const byId = new Map(SUBJECTS.map((s) => [s.id, s]));
export const subjectById = (id) => byId.get(id) ?? null;
// Not money set aside for someone, but a measure of the state's own accounts.
export const MEASURES = ['deficit', 'revenueDeficit', 'income'];

const usable = () => allDocuments.filter((d) => ['budget', 'survey'].includes(d.family) && !heldBack(d));
let cached;
// Newest paper first, so a figure printed again in a later budget is taken from there.
export const allFigures = () => (cached ??= usable().sort((a, b) => (b.period ?? '').localeCompare(a.period ?? '')).flatMap((d) => moneyFigures(d)));

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// "the Home department", "హోం శాఖ", "Higher Education विभाग": a department by its full name.
const NAMED = DEPARTMENTS.map((d) => ({
  code: d.code,
  length: d.name.length,
  pattern: new RegExp(`(?<![a-z])${escape(d.name)}(?:${d.name.includes(' ') ? '(?![a-z])' : ' (?:department|विभाग|శాఖ)'})|${escape(d.name_te)}`, 'i'),
})).sort((a, b) => b.length - a.length);

// The subject of a money question, or null.
export function subjectOf(question) {
  const q = question.normalize('NFC');
  const named = NAMED.find((d) => d.pattern.test(q));
  if (named) return byId.get(named.code) ?? SUBJECTS.find((s) => s.department === named.code);
  return SUBJECTS.find((s) => s.pattern?.test(q)) ?? null;
}
export const subjectOfDepartment = (code) => (DEPARTMENT_CODES.includes(code) ? byId.get(code) ?? null : null);

const round = (n) => Math.round(n * 100) / 100;

// { stage, year, crore, parts } for one subject, or null when a line of it is missing.
export function moneyFor(subject, stage, year, district = null) {
  const parts = subject.lines.map((line) => allFigures().find((f) => f.line === line && f.stage === stage && f.year === year && (f.district ?? null) === district));
  if (!parts.length || parts.some((p) => !p)) return null;
  return { stage, year, district, crore: round(parts.reduce((n, p) => n + p.crore, 0)), parts };
}

// The newest year that has this kind of figure, up to `until`.
export function latest(subject, stage, { until = '9999', district = null } = {}) {
  const years = [...new Set(allFigures().filter((f) => f.line === subject.lines[0] && f.stage === stage && (f.district ?? null) === district).map((f) => f.year))].sort().reverse();
  for (const year of years.filter((y) => y <= until)) {
    const found = moneyFor(subject, stage, year, district);
    if (found) return found;
  }
  return null;
}

// Every figure we hold for a district.
export const districtMoney = (district) => ['pension', 'gas', 'farmLoans'].flatMap((id) => ['released', 'paid', 'lent'].map((stage) => ({ subject: byId.get(id), found: latest(byId.get(id), stage, { district }) }))).filter((x) => x.found);

// The passage of the report that holds a figure, in the shape the answers use for evidence.
export function passageOf(figure) {
  const doc = allDocuments.find((d) => d.id === figure.doc);
  const { text } = doc.pages.find((p) => p.page === figure.page);
  const flat = text.replace(/\s+/g, ' ');
  const at = flat.indexOf(figure.raw);
  const start = Math.max(0, flat.lastIndexOf(figure.district ?? figure.line.split(' ')[0], at), at - 160);
  return { passage: { doc, page: figure.page, text }, quote: flat.slice(start, at + figure.raw.length) };
}
