// Settles which office a matter belongs to when the words of the message are enough, asks one
// question when a missing detail would change the office, and keeps up when a later message adds
// that detail. The cases are in data/boundaries.json.
import { readFileSync } from 'node:fs';
import { words } from '../words.js';
import { areaOf, districtOf } from './area.js';
import { rankDepartments } from './lexicon.js';

const pattern = (p) => (p && (p.latin || p.local) ? words(p.latin, p.local) : null);
export const BOUNDARIES = JSON.parse(readFileSync(new URL('../../data/boundaries.json', import.meta.url), 'utf8')).map((b) => ({
  ...b,
  topic: pattern(b.topic),
  unless: pattern(b.unless),
  options: b.options.map((o) => ({ ...o, when: pattern(o.when) })),
}));

const has = (p, text) => !!p && p.test(text.normalize('NFC'));
const MONEY = words('money|spen[dt]|cost|budget|funds?\\b|sanction|planned|how much|kharch|entha\\b|enta\\b|nidhu|kitn', 'ఖర్చు|ఎంత|నిధు|మంజూరు|బడ్జెట్|खर्च|कितन|बजट|राशि');
// "What is", "how much" and "list of" ask to be told something. The rest wants something done.
// One or two words alone ("roads", "street lights") name a subject of our village's records.
const wantsAction = (q) => !has(MONEY, q) && q.trim().split(/\s+/).length > 2;

const optionFor = (b, text, area) => b.options.find((o) => (o.when ? has(o.when, text) : o.area && o.area === area));

// A subject that belongs somewhere else on its own words: "water from a factory", "tribal village road".
const elsewhere = (b, text, enough = 2) => {
  const own = new Set([...b.options.map((o) => o.code), ...(b.both ?? []), b.otherwise]);
  const [top] = rankDepartments(text);
  return !!top && top.score >= enough && !own.has(top.code);
};

function boundaryOf(text) {
  for (const b of BOUNDARIES) {
    if (!has(b.topic, text) || has(b.unless, text) || (b.actionOnly && !wantsAction(text))) continue;
    if (!elsewhere(b, text)) return b;
  }
  return null;
}

const SPLIT = /[.!?;।]+\s*|,\s*(?:and|also)?\s*|\s+(?:and also|and|also|as well as|mariyu|alage|alaage|aur)\s+|\s+(?:మరియు|అలాగే|ఇంకా|और|साथ ही)\s+|(?<=కూడా)\s+|(?<=भी)\s+/i;

// { code, boundary } of one matter, on its words alone. code is null when they do not settle it.
function matterOf(text, area = areaOf(text)) {
  const b = boundaryOf(text);
  if (b) return { code: optionFor(b, text, area)?.code ?? b.otherwise ?? null, boundary: b.id };
  const [top, next] = rankDepartments(text);
  // 0.7 is one listed word with a spelling slip. A tie settles nothing.
  return { code: top && top.score >= 0.7 && (!next || top.score > next.score) ? top.code : null, boundary: null };
}
// Scholarship rules mention hostels, and hostel pages mention scholarships. A passage counts for a
// settled subject only when it speaks of it at least as often as of the others.
const SUBJECTS = ['scholarship', 'hostel', 'loan', 'pension'].map((id) => BOUNDARIES.find((b) => b.id === id));
const times = (b, text) => text.match(new RegExp(b.topic.source, 'gi'))?.length ?? 0;
export function mostlyAbout(id, text) {
  const own = SUBJECTS.find((b) => b.id === id);
  if (!own) return true;
  const mine = times(own, text);
  return mine > 0 && SUBJECTS.every((b) => times(b, text) <= mine);
}
export const departmentOf = (text, area) => matterOf(text, area).code;

// The departments of a message that raises more than one matter: "my ration card is cancelled and
// the pension stopped". `except` is the boundary the whole message settled, which is one matter.
export function mattersIn(text, except = null) {
  const area = areaOf(text);
  const parts = text.split(SPLIT).filter((part) => part?.trim().length > 3).map((part) => matterOf(part, areaOf(part) ?? area));
  return [...new Set(parts.filter((m) => m.code && !(except && m.boundary === except)).map((m) => m.code))];
}

const WORDS_IN_AN_ANSWER = 14; // a longer message without the old subject is a new matter

// { boundary, code, also, area, district, about, asked, changedFrom, followUp }
// code is null when the message does not settle it. `ask` holds the question to put to the citizen.
export function settle(clean, asked = [], memory = {}) {
  const before = [...asked].reverse();
  const area = areaOf(clean) ?? before.map(areaOf).find(Boolean) ?? memory.area ?? null;
  const district = districtOf(clean) ?? before.map(districtOf).find(Boolean) ?? memory.district ?? null;
  const base = { area, district, about: clean, code: null, also: [], ask: null, boundary: null, followUp: false, changedFrom: null };

  const own = boundaryOf(clean);
  if (own) {
    const option = optionFor(own, clean, area);
    if (option) return { ...base, boundary: own.id, code: option.code, also: option.also ?? [] };
    if (own.otherwise) return { ...base, boundary: own.id, code: own.otherwise };
    // "A tailoring course with certificate" is about the course, so there is nothing to ask.
    if (!own.actionOnly && elsewhere(own, clean, 1)) return base;
    return { ...base, boundary: own.id, ask: own.ask, both: own.both };
  }

  // Nothing new to route: is it the missing detail for the question before?
  const short = clean.split(/\s+/).length <= WORDS_IN_AN_ANSWER;
  const earlier = before.find((q) => boundaryOf(q)) ?? (memory.topic && boundaryOf(memory.topic) ? memory.topic : null);
  if (!short || !earlier) return base;
  const b = boundaryOf(earlier);
  const option = optionFor(b, clean, areaOf(clean));
  if (!option || elsewhere(b, clean, 1)) return base;
  const first = optionFor(b, earlier, areaOf(earlier) ?? memory.area ?? null)?.code ?? b.otherwise ?? null;
  return { ...base, boundary: b.id, code: option.code, also: option.also ?? [], about: `${earlier} (${clean})`, followUp: true, changedFrom: first && first !== option.code ? first : null };
}
