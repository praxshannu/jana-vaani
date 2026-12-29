// Checks the data files and names what is wrong, file and entry.
//   node scripts/checkData.mjs
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ROUTING } from '../lib/router/lexicon.js';
import { BOUNDARIES } from '../lib/router/settle.js';
import { allowed } from './updateReleases.mts';

const LANGUAGES = ['te', 'en', 'hi'];
const TYPES = ['work', 'document', 'release'];
const STATUSES = ['inProgress', 'notStarted', 'completed', null];
const SOURCE = ['title', 'issuer', 'url', 'checkedOn'];
const SITE_TYPES = ['documents', 'page', 'pages', 'manual'];
const REGISTRY = ['name', 'owner', 'jurisdiction', 'department'];

export function readData(folder = new URL('../data/', import.meta.url)) {
  const read = (name, missing) => {
    const file = new URL(name, folder);
    return existsSync(file) || missing === undefined ? JSON.parse(readFileSync(file, 'utf8')) : missing;
  };
  return {
    place: read('place.json'),
    records: read('records.json'),
    departments: read('departments.json'),
    watchlist: read('watchlist.json'),
    updates: read('updates.json'),
    documents: read('documents.json', []),
    lines: read('budget_lines.json', { subjects: [] }).subjects,
    needs: read('needs.json', { needs: [] }).needs,
    terms: read('terms.json', { terms: [] }).terms,
  };
}

const twice = (values) => [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
const isAmount = (v) => v === null || Number.isFinite(v);

export function checkData({ place, records, departments, watchlist, updates, documents, lines = [], needs = [], terms = [] }) {
  const problems = [];
  const say = (file, message) => problems.push(`${file}.json: ${message}`);

  for (const [name, value] of [['village', place.village], ['mandal', place.mandal], ['spendingChecked.on', place.spendingChecked?.on]]) {
    for (const language of LANGUAGES) if (!value?.[language]) say('place', `${name}.${language} is missing`);
  }
  if (!place.year) say('place', 'year is missing');
  const ids = records.map((r) => r.id);
  if (!ids.includes(place.rtiFeeRecord)) say('place', `rtiFeeRecord ${place.rtiFeeRecord} is not in records.json`);
  for (const work of place.spendingChecked?.works ?? []) {
    if (!ids.includes(`work-${work}`)) say('place', `checked work ${work} is not in records.json`);
  }

  const releases = updates.releases ?? [];
  for (const [file, list] of [['records', records], ['updates', releases]]) {
    for (const id of twice(list.map((r) => r.id))) say(file, `id ${id} is used twice`);
    for (const r of list) {
      if (!TYPES.includes(r.type)) say(file, `${r.id} type must be one of ${TYPES.join(', ')}`);
      if (!r.title?.en) say(file, `${r.id} title.en is missing`);
      for (const key of ['planned', 'spent']) if (!isAmount(r[key])) say(file, `${r.id} ${key} must be a number or null`);
      if (r.type === 'work' && !STATUSES.includes(r.status)) say(file, `${r.id} status must be inProgress, notStarted, completed or null`);
      for (const key of SOURCE) if (!r.source?.[key]) say(file, `${r.id} source.${key} is missing`);
      if (typeof r.source?.isDemo !== 'boolean') say(file, `${r.id} source.isDemo must be true or false`);
    }
  }

  const { departments: list = [], grievance } = departments;
  for (const code of twice(list.map((d) => d.code))) say('departments', `code ${code} is used twice`);
  for (const d of list) for (const key of ['code', 'name', 'name_te', 'handles']) if (!d[key]) say('departments', `${d.code} ${key} is missing`);
  if (!grievance?.phone) say('departments', 'grievance.phone is missing');

  const codes = new Set(list.map((d) => d.code));
  const known = new Set([...codes, ...(departments.central ?? []).map((c) => c.code)]);
  for (const url of twice(watchlist.map((site) => site.url))) say('watchlist', `${url} is listed twice`);
  for (const site of watchlist) {
    for (const key of REGISTRY) if (!site[key]) say('watchlist', `${site.url} ${key} is missing`);
    if (!SITE_TYPES.includes(site.type ?? 'documents')) say('watchlist', `${site.url} type must be one of ${SITE_TYPES.join(', ')}`);
    if (site.type === 'manual' ? !/^https:/.test(site.url) : !allowed(site.url)) say('watchlist', `${site.url} must be an https .gov.in or .nic.in address`);
    if (site.type === 'manual' && !site.reason) say('watchlist', `${site.url} is manual, so it needs a reason`);
    if (site.type === 'pages' && !site.follow) say('watchlist', `${site.url} needs "follow"`);
    if (!['ap', 'national'].includes(site.kb)) say('watchlist', `${site.url} kb must be "ap" or "national"`);
    if (site.department && !known.has(site.department)) say('watchlist', `${site.url} department ${site.department} is not in departments.json`);
    for (const [key, pattern] of [['match', site.match], ['follow', site.follow], ...Object.keys(site.departments ?? {}).map((p) => ['departments', p])]) {
      try {
        new RegExp(pattern ?? '');
      } catch {
        say('watchlist', `${site.url} ${key} is not a valid pattern`);
      }
    }
  }
  // A new department needs routing words and at least one source, so it is never half added.
  for (const code of codes) {
    if (!ROUTING.departments[code]) say('routing', `${code} has no routing words`);
    if (!watchlist.some((site) => site.department === code)) say('watchlist', `${code} has no source, not even a manual one`);
  }
  for (const code of Object.keys(ROUTING.departments)) if (!codes.has(code)) say('routing', `${code} is not in departments.json`);
  for (const b of BOUNDARIES) {
    for (const code of [...b.options.map((o) => o.code), ...(b.both ?? []), b.otherwise].filter(Boolean)) if (!codes.has(code)) say('boundaries', `${b.id} names ${code}, which is not a department`);
    if (!b.otherwise) for (const language of [...LANGUAGES, 'tenglish']) if (!b.ask?.[language]) say('boundaries', `${b.id} ask.${language} is missing`);
  }

  // Wording is never half translated, and every department has its budget line.
  const inAll = (file, name, value) => { for (const language of LANGUAGES) if (!value?.[language]) say(file, `${name} ${language} is missing`); };
  for (const s of lines) {
    if (!codes.has(s.department)) say('budget_lines', `${s.id} names ${s.department}, which is not a department`);
    if (!s.lines?.length) say('budget_lines', `${s.id} has no budget line`);
    inAll('budget_lines', `${s.id} name`, s.name);
  }
  if (lines.length) for (const code of codes) if (!lines.some((s) => s.department === code)) say('budget_lines', `${code} has no subject`);
  for (const t of terms) for (const key of ['name', 'meaning']) inAll('terms', `${t.id} ${key}`, t[key]);
  for (const n of needs) {
    inAll('needs', `${n.id} name`, n.name);
    for (const s of n.schemes) {
      if (!codes.has(s.department)) say('needs', `${s.name} names ${s.department}, which is not a department`);
      if (!s.quote || !s.doc) say('needs', `${s.name} needs a document and a quote from it`);
      inAll('needs', `${s.name} about`, s.about);
    }
  }

  for (const d of documents) {
    for (const key of ['id', 'title', 'url', 'checkedOn']) if (!d[key]) say('documents', `${d.id} ${key} is missing`);
    if (!d.pages?.length) say('documents', `${d.id} has no pages`);
    if (d.pages?.some((page) => /<\/?(?:a|p|img|div|span)\b|onclick=/i.test(page.text))) say('documents', `${d.id} has web page code in its text`);
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = checkData(readData());
  console.log(problems.join('\n') || 'Data files are fine.');
  process.exit(problems.length ? 1 : 0);
}
