// What the admin page shows: how well each department is covered and what needs a person. It reads
// the same files as the answers, holds no secret and changes nothing.
import { readFileSync } from 'node:fs';
import { allDocuments, allReviews, heldBack } from './documents.js';

const read = (url) => JSON.parse(readFileSync(url, 'utf8'));
const FRESH_DAYS = 30;
const OLD_YEARS = 3;
const DAY = 86_400_000;

// A file the collector could not use, and that only a person can sort out.
const NEEDS_PERSON = /scanned|letters broken|too big|too long|may need a browser/i;

export const loadAll = () => ({
  registry: read(new URL('../data/watchlist.json', import.meta.url)),
  updates: read(new URL('../data/updates.json', import.meta.url)),
  departments: read(new URL('../data/departments.json', import.meta.url)),
  documents: allDocuments,
  reviews: allReviews,
});

const newest = (dates) => dates.filter(Boolean).sort().at(-1) ?? null;

export function collectionStatus({ registry, updates, departments, documents, reviews }, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const stale = new Date(now - FRESH_DAYS * DAY).toISOString().slice(0, 10);
  const old = `${now.getUTCFullYear() - OLD_YEARS}${today.slice(4)}`;
  const held = new Map(documents.map((d) => [d.id, heldBack(d, { reviews, today })]));
  const brief = (d) => ({ id: d.id, title: d.title, department: d.department, url: d.url, version: d.version ?? 1, publishedOn: d.publishedOn, checkedOn: d.checkedOn });

  const sources = registry.map((s) => {
    const { lastSuccess = null, error = null, failures = 0 } = updates.sites?.[s.url] ?? {};
    const manual = s.type === 'manual';
    return { name: s.name, url: s.url, department: s.department, covers: [...new Set([s.department, ...Object.values(s.departments ?? {})])], owner: s.owner, jurisdiction: s.jurisdiction, kinds: s.kinds, manual, reason: s.reason ?? null, lastSuccess, error: manual ? null : error, failures };
  });

  const list = [...departments.departments, ...(departments.central ?? []).map((c) => ({ ...c, central: true }))];
  const byDepartment = list.map((d) => {
    // A district's page of services covers several departments.
    const own = sources.filter((s) => s.covers.includes(d.code)).sort((a, b) => Number(b.department === d.code) - Number(a.department === d.code));
    const docs = documents.filter((x) => x.department === d.code);
    const usable = docs.filter((x) => !held.get(x.id)).length;
    const working = own.filter((s) => !s.manual && !s.error && s.lastSuccess).length;
    return {
      code: d.code, name: d.name, central: !!d.central, sources: own, documents: docs.length, usable,
      lastSuccess: newest(own.map((s) => s.lastSuccess)),
      // "covered" still means only that some official text is held, never that every rule is.
      coverage: usable && working ? 'covered' : usable ? 'limited' : 'none',
    };
  });

  const review = [
    ...documents.filter((d) => d.review && reviews[d.id]?.version !== (d.version ?? 1)).map((d) => ({ ...brief(d), reason: d.review.reason, since: d.review.since, blocking: d.review.blocking })),
    ...Object.entries(updates.skipped ?? {}).filter(([, why]) => NEEDS_PERSON.test(why)).map(([url, why]) => ({ id: null, title: decodeURI(url).split('/').filter(Boolean).at(-1), department: null, url, version: null, publishedOn: null, checkedOn: null, reason: why, since: null, blocking: true })),
  ].sort((a, b) => Number(b.blocking && !!b.id) - Number(a.blocking && !!a.id)); // what one approval would put to use comes first
  const outdated = documents.flatMap((d) => {
    const why = ['ended', 'gone'].includes(held.get(d.id)) ? held.get(d.id) : d.checkedOn < stale ? 'notCheckedLately' : d.publishedOn && d.publishedOn < old ? 'oldDate' : null;
    return why ? [{ ...brief(d), why }] : [];
  });

  return {
    lastUpdated: updates.lastUpdated ?? null,
    summary: {
      departments: departments.departments.length,
      covered: byDepartment.filter((d) => !d.central && d.coverage !== 'none').length,
      sources: sources.length, automatic: sources.filter((s) => !s.manual).length, failing: sources.filter((s) => s.error).length,
      documents: documents.length, usable: documents.filter((d) => !held.get(d.id)).length,
      review: review.length, outdated: outdated.length,
    },
    departments: byDepartment,
    changes: (updates.changes ?? []).slice(0, 60),
    failures: [
      ...sources.filter((s) => s.error).map((s) => ({ url: s.url, department: s.department, error: s.error, attempts: s.failures, lastFailed: null })),
      ...(updates.failures ?? []).map(({ url, department, error, attempts, lastFailed }) => ({ url, department, error, attempts, lastFailed })),
    ],
    review,
    outdated,
    candidates: Object.entries(updates.candidates ?? {}).map(([host, c]) => ({ host, ...c })),
    runs: (updates.runs ?? []).slice(0, 10),
  };
}
