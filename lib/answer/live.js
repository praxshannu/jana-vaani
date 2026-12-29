// When the saved text has no answer, looks at the department's own official pages that are missing
// from the knowledge base or not checked for a while. Only pages in the registry, only when
// robots.txt allows it, and only for a few seconds.
import { existsSync, readFileSync } from 'node:fs';
import { allDocuments, buildIndex, findPassages, heldBack } from '../documents.js';
import { datesIn, pageText, pageTitle, readable } from '../extract.js';
import { robotsRules } from '../robots.js';
import { fromPassages } from './officialDocuments.js';

const file = new URL('../../data/watchlist.json', import.meta.url);
const REGISTRY = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
const STALE_DAYS = 30;
const MOST = 2;
const TIMEOUT_MS = 5000;

// On in production. Tests and offline work turn it on when they mean to.
const isOn = () => (process.env.LIVE_SOURCES ?? (process.env.NODE_TEST_CONTEXT ? 'off' : 'on')) === 'on';
const official = (url) => /^https:\/\/[^/]+\.(?:gov|nic)\.in\//.test(url);

export function pagesToCheck(code, { registry = REGISTRY, documents = allDocuments, now = Date.now() } = {}) {
  const old = new Date(now - STALE_DAYS * 86_400_000).toISOString().slice(0, 10);
  return registry
    .filter((s) => s.type === 'page' && s.department === code && official(s.url))
    .filter((s) => {
      const saved = documents.find((d) => d.url === s.url);
      return !saved || saved.checkedOn < old || heldBack(saved) === 'gone';
    })
    .slice(0, MOST);
}

const get = (url) => fetch(url, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; JanaVaaniBot/1.0; public information reader)' } });

async function readNow(site) {
  const { origin, pathname } = new URL(site.url);
  const robots = await get(`${origin}/robots.txt`).catch(() => null);
  if (!robots || robots.status >= 500 || (robots.ok && !robotsRules(await robots.text())(pathname))) return null;
  const res = await get(site.url);
  if (!res.ok || !/html/i.test(res.headers.get('content-type') ?? '')) return null;
  const html = await res.text();
  const text = pageText(html);
  if (text.length < 150 || !readable(text, { web: true })) return null;
  return {
    id: `live-${site.department}`, kb: site.kb, department: site.department, title: site.title ?? pageTitle(html), issuer: new URL(site.url).hostname, url: site.url,
    jurisdiction: site.jurisdiction, checkedOn: new Date().toISOString().slice(0, 10), pages: [{ page: 1, text }], ...datesIn(text),
  };
}

// The same shape as fromDocuments, or null. A page that fails is no answer, and never an error.
export async function fromLiveSources(turn, department, searchWords, options) {
  const code = turn.trace.code;
  if (!isOn() || turn.phone || !department || !code) return null; // a caller cannot wait that long
  const pages = pagesToCheck(code, options);
  if (!pages.length) return null;
  const documents = (await Promise.all(pages.map((site) => readNow(site).catch(() => null)))).filter(Boolean);
  if (!documents.length) return null;
  const passages = findPassages(`${searchWords} ${turn.settled.about}`, { index: buildIndex(documents), limit: 5 });
  return passages.length ? fromPassages(turn.settled.about, passages, turn.language) : null;
}
