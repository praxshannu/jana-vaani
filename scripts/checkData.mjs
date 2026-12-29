// Checks the data files and names what is wrong, file and entry.
//   node scripts/checkData.mjs
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { allowed } from './updateReleases.mts';

const LANGUAGES = ['te', 'en', 'hi'];
const TYPES = ['work', 'document', 'release'];
const STATUSES = ['inProgress', 'notStarted', 'completed', null];
const SOURCE = ['title', 'issuer', 'url', 'checkedOn'];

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
  };
}

const twice = (values) => [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
const isAmount = (v) => v === null || Number.isFinite(v);

export function checkData({ place, records, departments, watchlist, updates, documents }) {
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

  for (const entry of watchlist) {
    const site = typeof entry === 'string' ? { url: entry, kb: 'national' } : entry;
    if (!allowed(site.url)) say('watchlist', `${site.url} must be an https .gov.in or .nic.in address`);
    if (!['ap', 'national'].includes(site.kb)) say('watchlist', `${site.url} kb must be "ap" or "national"`);
    try {
      new RegExp(site.match ?? '');
    } catch {
      say('watchlist', `${site.url} match is not a valid pattern`);
    }
  }

  for (const d of documents) {
    for (const key of ['id', 'title', 'url', 'checkedOn']) if (!d[key]) say('documents', `${d.id} ${key} is missing`);
    if (!d.pages?.length) say('documents', `${d.id} has no pages`);
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = checkData(readData());
  console.log(problems.join('\n') || 'Data files are fine.');
  process.exit(problems.length ? 1 : 0);
}
