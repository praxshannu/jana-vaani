// The citizen's view of one official paper, in seven parts: what it says, why it matters locally, the
// figures explained, what changed, what is uncertain, what to do next, and the source with its pages.
// Code builds it for every paper we hold, so a new report is explained as soon as it is collected.
// An explanation written for one paper (data/explanations.json) is added only while its quotes are
// still on the page and its figures are in it.
import { existsSync, readFileSync } from 'node:fs';
import { departmentOffice, DEPARTMENTS } from '../departments.js';
import { allDocuments, heldBack, passageWith, terms } from '../documents.js';
import { fill, STAGE, UNIT } from '../answer/citizenWords.js';
import { districtName } from '../router/area.js';
import { ROUTING } from '../router/lexicon.js';
import { numbersMatch } from '../text.js';
import { moneyFigures } from './figures.js';
import { currentYear, yearBefore } from '../intent.js';
import { MEASURES, moneyFor, subjectById, SUBJECTS } from './money.js';
import * as V from './viewWords.js';

const read = (name) => JSON.parse(readFileSync(name, 'utf8'));
const extraFile = new URL('../../data/explanations.json', import.meta.url);
const EXTRA = existsSync(extraFile) ? read(extraFile).reports : {};
const registry = read(new URL('../../data/watchlist.json', import.meta.url));
const { central = [] } = read(new URL('../../data/departments.json', import.meta.url));

const MOST_NUMBERS = 14;
const MOST_QUOTES = 5;
const YEAR_MS = 365 * 86_400_000;

const amountOf = (crore, language) => {
  const n = Math.abs(crore);
  return `₹${n >= 100 ? Math.round(n).toLocaleString('en-IN') : String(n)} ${UNIT[language]}`;
};
const officeOf = (code, language) => departmentOffice(code)?.[language] ?? central.find((c) => c.code === code)?.name ?? null;
const flat = (s) => s.replace(/\s+/g, ' ').trim();
const aboutOf = (title) => title.match(/ on (?!behalf)(.+?)(?: pertaining| for the (?:year|period)| Government of|$)/i)?.[1] ?? title.replace(/^Report (?:No\.? ?)?\d+ of \d{4}\s*[–-]?\s*/i, '').replace(/ (?:pertaining|for the year).*$/i, '');

// Budget lines of this paper, newest plan first, for the subjects it holds.
const STAGE_ORDER = ['budget', 'revised', 'actual', 'released', 'paid', 'lent'];
function moneyNumbers(doc, language, district) {
  const figures = moneyFigures(doc);
  const own = SUBJECTS.filter((s) => s.id !== 'income' && s.lines.every((line) => figures.some((f) => f.line === line)));
  // The department volumes repeat heads of department; the subject with the whole department comes first.
  return own.flatMap((s) => {
    const mine = figures.filter((f) => s.lines.includes(f.line) && (f.district ? f.district === district : true));
    const keys = [...new Map(mine.map((f) => [`${f.stage}|${f.year}|${f.district ?? ''}`, f])).values()];
    return keys.flatMap((k) => {
      const parts = s.lines.map((line) => mine.find((f) => f.line === line && f.stage === k.stage && f.year === k.year && f.district === k.district));
      if (parts.some((p) => !p)) return [];
      const crore = Math.round(parts.reduce((n, p) => n + p.crore, 0) * 100) / 100;
      return [{ subject: s.id, stage: k.stage, year: k.year, district: k.district ?? null, crore, raw: parts[0].raw, page: parts[0].page, people: parts[0].people ?? null, until: parts[0].until ?? null, name: s.name[language] }];
    }).sort((a, b) => Number(!!b.district) - Number(!!a.district) || Number(b.year === doc.period) - Number(a.year === doc.period) || b.year.localeCompare(a.year) || STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage));
  });
}

function explainMoney(n, doc, language) {
  const state = n.district || MEASURES.includes(n.subject) || n.subject === 'state' ? null : moneyFor(subjectById('state'), n.stage, n.year);
  const share = state && n.crore > 0 && n.stage === 'budget' ? ((n.crore / state.crore) * 100).toFixed(1) : null;
  return {
    label: n.district ? `${n.name}, ${districtName(n.district, language)}` : n.name, stage: n.stage, stageLabel: STAGE[n.stage][language], year: n.year, until: n.until, district: n.district, people: n.people, crore: n.crore,
    amount: `${n.crore < 0 && !MEASURES.includes(n.subject) ? '-' : ''}${amountOf(n.crore, language)}`, raw: n.raw, page: n.page, url: `${doc.url}#page=${n.page}`,
    meaning: [V.MEANING[n.stage][language], share && share !== '0.0' && fill(V.SHARE[language], { year: n.year, share })].filter(Boolean).join(' '),
  };
}

// Lines of a page of rules that give a fee, an amount, an age, a share or a time limit.
const RULE = /(?<![a-z])(?:rs\.?|₹|rupees)[ .]*\d[\d,]*(?:\.\d+)?(?:\s?\/-)?|\d+(?:\.\d+)? ?(?:%|per ?cent)|(?<![\d.,])\d{1,3} (?:years?|days?|months?)\b/gi;
const NOT_A_RULE = /page \d|\bmb\b|copyright|visitor|since \d{4}|w\.?e\.?f/i;
// A figure with the words before it, which say what it is for.
const ruleIn = (line) =>
  [...line.matchAll(RULE)].map((m) => {
    if (line.length <= 200) return { raw: m[0].trim(), label: line };
    const from = m.index < 110 ? 0 : line.indexOf(' ', m.index - 110) + 1;
    return { raw: m[0].trim(), label: `${from ? '… ' : ''}${line.slice(from, m.index + m[0].length)}${line.slice(m.index + m[0].length).match(/^[^.,;]{0,40}(?=[.,; ]|$)/)?.[0] ?? ''}`.trim() };
  });
function ruleNumbers(doc, language) {
  const seen = new Set();
  return doc.pages.flatMap(({ page, text }) =>
    text.split('\n').map(flat).filter((line) => line.length >= 15 && !NOT_A_RULE.test(line) && (line.match(/[a-z\u0900-\u0c7f]{3,}/gi) ?? []).length >= 3).flatMap((line) => {
      const found = line.length <= 200 ? ruleIn(line).slice(0, 1) : ruleIn(line);
      return found.filter(({ label }) => !seen.has(label) && seen.add(label)).map(({ raw, label }) => ({ label, stage: null, stageLabel: null, year: null, district: null, crore: null, amount: raw, raw, page, url: `${doc.url}#page=${page}`, meaning: V.MEANING.printed[language] }));
    }));
}

// The paper's own sentences on who, what papers, how and by when.
const TELLS = /eligib|entitled|document|enclos|proof|apply|application|benefit|fee|within|procedure|submit|required|shall|scheme|function|service/i;
function quotesOf(doc) {
  // A long paragraph gives its first sentences, cut at a word.
  const cut = (line) => (line.length <= 320 ? line : line.slice(0, 300).replace(/\s\S*$/, ''));
  const lines = doc.pages.flatMap(({ page, text }) => text.split('\n').map((line) => ({ page, text: cut(flat(line)) })));
  const good = lines.filter((l) => l.text.length >= 40 && l.text.length <= 320 && (l.text.match(/\p{L}{2,}/gu) ?? []).length >= 6 && !/https?:|\[removed\]|<>/.test(l.text));
  const best = good.filter((l) => TELLS.test(l.text));
  return (best.length ? best : good).slice(0, MOST_QUOTES);
}

function changesOf(doc, language, numbers) {
  const out = [];
  const subject = SUBJECTS.find((s) => s.id === numbers.find((n) => !n.district)?.subject);
  if (subject && doc.period) {
    const [to, from] = [moneyFor(subject, 'budget', doc.period), moneyFor(subject, 'budget', yearBefore(doc.period))];
    const name = subject.name[language];
    if (to && from && from.crore) {
      const [a, b] = [Math.abs(from.crore), Math.abs(to.crore)];
      out.push(fill(V.CHANGES.budget[language], { name, from: from.year, to: to.year, before: amountOf(a, language), after: amountOf(b, language), percent: ((Math.abs(b - a) / a) * 100).toFixed(1), direction: V.CHANGES[b >= a ? 'more' : 'less'][language] }));
    }
    const revised = moneyFor(subject, 'revised', yearBefore(doc.period));
    if (from && revised) out.push(fill(V.CHANGES.short[language], { year: from.year, name, planned: amountOf(from.crore, language), revised: amountOf(revised.crore, language) }));
  }
  if ((doc.version ?? 1) > 1 && doc.changedOn) out.push(fill(V.CHANGES[doc.review?.reason === 'figuresChanged' ? 'figures' : 'words'][language], { date: doc.changedOn }));
  if (!out.length && doc.period) {
    const bare = (d) => d.title.replace(/\d{4}[-–/ ]\d{2,4}|\b[A-Z][a-z]{2,8}\b(?= \d{4})|[A-Z]{3} \d{4}|\d{4}/g, '').replace(/[^a-z]+/gi, '').toLowerCase();
    const others = allDocuments.filter((d) => d.id !== doc.id && d.family === doc.family && d.period && d.period !== doc.period && bare(d) === bare(doc) && !heldBack(d)).map((d) => d.period);
    if (others.length) out.push(fill(V.CHANGES.editions[language], { periods: [...new Set(others)].sort().reverse().slice(0, 3).join(', ') }));
  }
  return out.length ? out : [V.CHANGES.none[language]];
}

// Another paper of the same department where nearly the same line has another amount. Strict on
// purpose: a wrong warning that two papers disagree would send people to an office for nothing.
const AMOUNT = /(?<![a-z])(?:rs\.?|₹|rupees)[ .]*\d[\d,]*(?:\.\d+)?/gi;
const SCALE = /every|exceed|maximum|minimum|above|up ?to|part there/i; // a step of a scale, not the fee itself
const oneAmount = (line) => {
  const all = line.length >= 25 && line.length <= 240 && !SCALE.test(line) ? line.match(AMOUNT) ?? [] : [];
  return all.length === 1 ? { raw: all[0], value: Number(all[0].replace(/[^\d.]/g, '').replace(/^\./, '')), about: new Set(terms(line.replace(AMOUNT, ' ').replace(/\d+/g, ' ')).filter((t) => t !== 'rs')) } : null;
};
export function sameLineOtherAmount(doc, others) {
  const lines = (d) => d.pages.flatMap((p) => p.text.split('\n').map((line) => oneAmount(flat(line)))).filter((l) => l && l.about.size >= 5);
  const mine = lines(doc);
  if (!mine.length) return null;
  for (const other of others) {
    for (const theirs of lines(other)) {
      const same = mine.find((m) => m.value !== theirs.value && [...m.about].filter((t) => theirs.about.has(t)).length / Math.max(m.about.size, theirs.about.size) >= 0.9);
      if (same) return { doc: other, figure: theirs.raw, own: same.raw };
    }
  }
  return null;
}
const RULES = ['service', 'scheme', 'charter', 'order'];
const conflicts = new Map();
function conflictOf(doc) {
  if (!RULES.includes(doc.family)) return null;
  if (!conflicts.has(doc.id)) conflicts.set(doc.id, sameLineOtherAmount(doc, allDocuments.filter((d) => d.id !== doc.id && d.department === doc.department && RULES.includes(d.family) && !heldBack(d))));
  return conflicts.get(doc.id);
}

function uncertainOf(doc, language, numbers) {
  const say = (key, values = {}) => fill(V.UNCERTAIN[key][language], values);
  const spent = numbers.filter((n) => n.stage === 'actual' && !n.district).map((n) => n.year).sort().at(-1);
  const dated = doc.publishedOn ?? doc.effectiveOn;
  const conflict = conflictOf(doc);
  const list = [
    doc.family === 'audit' && say('findings'),
    doc.family === 'budget' && say('split'),
    doc.family === 'budget' && spent && say('accounts', { year: spent }),
    ['survey', 'statistics', 'annual'].includes(doc.family) && say('estimate'),
    doc.kept && say('part', doc.kept),
    conflict && say('conflict', { title: conflict.doc.title, figure: conflict.figure }),
    doc.review?.reason === 'formerScheme' && say('former'),
    !dated && !doc.period && say('noDate'),
    dated && Date.now() - Date.parse(dated) > YEAR_MS && !['audit', 'budget'].includes(doc.family) && say('old', { year: dated.slice(0, 4) }),
  ].filter(Boolean);
  return list.length ? list : [say('confirm', { date: doc.checkedOn })];
}

function stepsOf(doc, language, mainDepartment) {
  const office = officeOf(mainDepartment, language);
  const site = ROUTING.sites[mainDepartment];
  const first = doc.family === 'audit' ? 'auditAsk' : ['budget', 'survey', 'statistics', 'annual'].includes(doc.family) ? 'share' : doc.family === 'scheme' && doc.kb === 'ap' ? 'secretariat' : 'office';
  return [
    office && { text: fill(V.STEPS[first][language], { office }), url: null },
    { text: V.STEPS.source[language], url: doc.url },
    site && { text: fill(V.STEPS.site[language], { name: site.name }), url: site.url },
    { text: V.STEPS.rti[language], url: null },
  ].filter(Boolean);
}

// The explanation written for this paper, while every quote is on its page and every figure is in it.
export function writtenFor(doc, language, extra = EXTRA) {
  const own = extra[doc.id];
  if (!own || own.version !== (doc.version ?? 1)) return null;
  const pages = doc.pages.map((p) => ({ doc, page: p.page, text: p.text }));
  const passages = own.quotes.map((q) => passageWith(q, pages));
  if (!passages.length || passages.some((p) => !p)) return null;
  const said = own[language];
  return said?.length && said.every((line) => numbersMatch(line, [...passages.map((p) => p.text), doc.title, doc.period, doc.publishedOn])) ? { lines: said, pages: passages.map((p) => p.page) } : null;
}

export function reportView(doc, language, { district = null } = {}) {
  const words = V.FAMILY[doc.family];
  const money = ['budget', 'survey'].includes(doc.family) ? moneyNumbers(doc, language, district) : [];
  const numbers = (money.length ? money.map((n) => explainMoney(n, doc, language)) : ruleNumbers(doc, language)).slice(0, MOST_NUMBERS);
  const forPeriod = doc.period ? fill(V.FOR_PERIOD[language], { period: doc.period }) : '';
  const main = SUBJECTS.find((s) => s.id === money.find((n) => !n.district)?.subject);
  const planned = money.find((n) => n.stage === 'budget' && !n.district);
  const written = writtenFor(doc, language);
  const quotes = quotesOf(doc);
  const pages = [...new Set([...numbers.map((n) => n.page), ...(written?.pages ?? []), ...quotes.map((q) => q.page)])].sort((a, b) => a - b).slice(0, 12);
  const department = main?.department ?? doc.department;
  return {
    id: doc.id, title: doc.title, family: doc.family, familyName: words.name[language], department: { code: department, name: officeOf(department, language) ?? department },
    geography: doc.jurisdiction ?? (doc.kb === 'ap' ? 'Andhra Pradesh' : 'India'), period: doc.period ?? null, publishedOn: doc.publishedOn ?? null, effectiveOn: doc.effectiveOn ?? null, checkedOn: doc.checkedOn, version: doc.version ?? 1, kept: doc.kept ?? null,
    subject: main?.id ?? null,
    says: [
      fill(words.says[language], { period: doc.period ?? '', forPeriod, title: doc.title, about: aboutOf(doc.title) }).replace(/ {2,}/g, ' '),
      ...(written?.lines ?? []),
      planned && fill(V.DEPARTMENT_SAYS[language], { name: planned.name, amount: amountOf(planned.crore, language), year: planned.year }),
    ].filter(Boolean),
    matters: [words.matters[language]],
    numbers,
    changes: changesOf(doc, language, money),
    uncertain: uncertainOf(doc, language, money),
    steps: stepsOf(doc, language, department),
    quotes,
    source: { url: doc.url, issuer: doc.issuer, title: doc.title, pages: pages.length ? pages : [doc.pages[0].page], language: doc.language ?? null },
  };
}

// Every paper that may be used, the papers of each department, and what cannot be collected.
export function reportList() {
  const usable = allDocuments.filter((d) => !heldBack(d));
  const lines = new Map(usable.filter((d) => d.family === 'budget').map((d) => [d.id, new Set(moneyFigures(d).map((f) => f.line))]));
  const reports = usable
    .map((d) => ({ id: d.id, title: d.title, family: d.family, department: d.department, period: d.period ?? null, publishedOn: d.publishedOn ?? null, checkedOn: d.checkedOn, geography: d.jurisdiction ?? (d.kb === 'ap' ? 'Andhra Pradesh' : 'India'), issuer: d.issuer, url: d.url }))
    .sort((a, b) => Object.keys(V.FAMILY).indexOf(a.family) - Object.keys(V.FAMILY).indexOf(b.family) || (b.period ?? b.publishedOn ?? '').localeCompare(a.period ?? a.publishedOn ?? '') || a.title.localeCompare(b.title));
  const departments = DEPARTMENTS.map(({ code, name, name_te }) => {
    const own = SUBJECTS.filter((s) => s.department === code);
    const inBudget = [...lines].filter(([, set]) => own.some((s) => s.lines.every((l) => set.has(l)))).map(([id]) => id);
    return { code, name, nameTe: name_te, reports: [...new Set([...inBudget, ...usable.filter((d) => d.department === code).map((d) => d.id)])] };
  });
  return {
    families: Object.fromEntries(Object.entries(V.FAMILY).map(([key, f]) => [key, f.name])),
    reports, departments,
    gaps: registry.filter((s) => s.type === 'manual').map((s) => ({ name: s.name, department: s.department, owner: s.owner, url: s.url, reason: s.reason })),
    year: currentYear(),
  };
}
export const reportById = (id) => allDocuments.find((d) => d.id === id && !heldBack(d)) ?? null;
