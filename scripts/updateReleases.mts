// Reads the source registry (data/watchlist.json) and saves what is new or changed (docs/KNOWLEDGE_BASE.md):
//   data/updates.json    notices, and what happened on each site: successes, failures, changes
//   data/documents.json  the current text of each document and page
//   data/versions/       the earlier text of each document that changed
//   data/inbox/          the current text as Markdown, for the Sarvam knowledge bases
// No AI is used, so nothing can be added to what the page or PDF says.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { datesIn, decode as decodeEntities, kindOf, languageOf, pageText, pageTitle, readable, sameFigures } from '../lib/extract.js';
import { familyOf, periodInAddress, periodOf } from '../lib/reports/family.js';
import { schemeOf, topicsOf, usesFormerScheme } from '../lib/router/lexicon.js';
import { HttpError, allowed, open, politely, reasonOf, robotsFor, type Get } from './collect/fetcher.mts';
import { ocrPdf } from './collect/ocr.mts';
import { listsPeople, readBytes, readPdf, usablePages, withoutContacts, type Limits, type Page } from './readDocument.mts';

export { allowed, robotsRules } from './collect/fetcher.mts';

type Release = { id: string; publishedOn?: string | null; source: { url: string; checkedOn: string; [key: string]: unknown }; [key: string]: unknown };
type Review = { reason: string; since: string; blocking: boolean };
export type Doc = {
  id: string; kb: 'ap' | 'national'; department: string; title: string; publishedOn: string | null;
  issuer: string; url: string; checkedOn: string; hash: string; pages: Page[];
  // Written by the collector. Documents saved before it kept versions may not have them.
  version?: number; kind?: string; language?: string; jurisdiction?: string; topics?: string[]; scheme?: string | null;
  firstSeenOn?: string; changedOn?: string | null; effectiveOn?: string | null; endsOn?: string | null;
  // The sort of paper, the period it covers, and how much of a long report is held.
  family?: string; period?: string | null; kept?: { pages: number; of: number } | null;
  alsoAt?: string[]; review?: Review | null; goneOn?: string | null;
};
export type Version = Pick<Doc, 'id' | 'title' | 'url' | 'publishedOn' | 'checkedOn' | 'hash' | 'pages'> & {
  version: number; effectiveOn: string | null; replacedOn: string;
};
export type Site = {
  url: string; kb: 'ap' | 'national'; department?: string; type?: 'documents' | 'page' | 'pages' | 'manual';
  name?: string; owner?: string; jurisdiction?: string; kinds?: string[]; match?: string; follow?: string; max?: number;
  title?: string; departments?: Record<string, string>; reason?: string;
  // For long reports: words a kept page must have, tables, and higher limits. `heading` finds the title of a web page.
  keep?: string; tables?: boolean; byPage?: boolean; maxPages?: number; maxMb?: number; heading?: string;
  newest?: number; // take only the newest editions, by the year in the address or the link
};
export type Failure = { url: string; department: string; error: string; attempts: number; firstFailed: string; lastFailed: string };
export type Change = { on: string; kind: 'new' | 'changed' | 'gone'; id: string; title: string; department: string; url: string; version: number; figuresChanged?: boolean };
export type Run = { at: string; sites: number; failed: number; added: number; changed: number; gone: number };
type State = {
  lastUpdated: string | null; releases: Release[]; documents?: Doc[]; seen?: string[]; skipped?: Record<string, string>;
  sites?: Record<string, { lastSuccess: string | null; error: string | null; lastTried?: string; failures?: number }>;
  failures?: Failure[]; changes?: Change[]; runs?: Run[]; candidates?: Record<string, { firstSeen: string; seenOn: string }>;
};
type Link = { url: string; text: string; row: string };
type Notice = { title: string; date: string; publishedOn: string };

const RECHECK_DAYS = 7;
const RECHECKS_PER_RUN = 10;
const MAX_DOCUMENTS = 600;
const SHORTEST_PAGE = 150; // letters
const GONE_AFTER = 2; // runs in a row that found nothing at the address
const DAY = 86_400_000;

const decode = (s: string) => decodeEntities(s).replace(/\s+/g, ' ').trim();
const words = (html: string) => decode(html.replace(/<[^>]+>/g, ' '));

// Every address on a page, with the words of its link.
function anchors(body: string, base: string): Link[] {
  const found = new Map<string, Link>();
  for (const m of body.matchAll(/<a\s[^>]*?href\s*=\s*["']([^"'#]+)[^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const url = new URL(decode(m[1]), base).href;
      const text = words(m[2]);
      if (!found.get(url)?.text) found.set(url, { url, text, row: '' });
    } catch {
      // Not an address.
    }
  }
  return [...found.values()];
}

// RSS items, or else the document links on an HTML page, each with its own text and table row.
function links(page: string, base: string): Link[] {
  const body = page.replace(/href\s*=\s*/gi, 'href=');
  const found: Link[] = [];
  const add = (href: string, text: string, row: string) => {
    let url: string;
    try {
      url = new URL(href.trim().replace(/&amp;/g, '&'), base).href;
    } catch {
      return;
    }
    if (allowed(url) && url !== base && !found.some((l) => l.url === url)) found.push({ url, text, row });
  };
  if (body.includes('<item')) {
    for (const m of body.matchAll(/<item[\s\S]*?<link>\s*(?:<!\[CDATA\[)?([^<\]]+)/g)) add(m[1], '', '');
    return found;
  }
  const isDocument = (href: string) => /\.pdf($|\?)|\/document\//i.test(href);
  for (const [row] of body.matchAll(/<tr[\s>][\s\S]*?<\/tr>/gi)) {
    for (const m of row.matchAll(/<a\s[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) if (isDocument(m[1])) add(m[1], words(m[2]), row);
    for (const m of row.matchAll(/href=["']([^"']+)["']/gi)) if (isDocument(m[1])) add(m[1], '', row);
  }
  for (const m of body.matchAll(/<a\s[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) if (isDocument(m[1])) add(m[1], words(m[2]), '');
  for (const m of body.matchAll(/href=["']([^"']+)["']/gi)) if (isDocument(m[1])) add(m[1], '', '');
  return found;
}

const asNotice = (title: string, [, day, month, year]: RegExpMatchArray): Notice => ({
  title, date: `${day}/${month}/${year}`, publishedOn: `${year}-${month}-${day}`,
});
const DATE_CELL = /<td[^>]*>\s*(\d{2})\/(\d{2})\/(20\d{2})\s*<\/td>/;

// What a notice page states about itself, or null when it has no title or publish date. The date
// must fill a table cell by itself, so a date written inside the title is never taken.
function stated(html: string): Notice | null {
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').split(' | ')[0];
  const cell = /Publish(?:ed)?\s*(?:Date|on)/i.test(html) && html.match(DATE_CELL);
  return title && cell ? asNotice(title, cell) : null;
}

// The same from one row of a list: the first cell is the title, and a cell of its own is the date.
function statedInRow(row: string): Notice | null {
  const title = words(row.match(/<td[^>]*>([\s\S]*?)<\/td>/i)?.[1] ?? '');
  const cell = row.match(DATE_CELL);
  return title && cell ? asNotice(title, cell) : null;
}

const uriDecoded = (url: string) => {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
};

// The link text, or the file name when the link only says "Fees" or "Download".
function titleOf({ url, text: words }: Link, shortest = 12): string {
  const text = words.replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s*-\s*download$/i, '');
  if (text.length >= shortest) return text.replace(/^\d+\. /, '').replace(/\s*(?:PDF)?\s*[\d.]+ ?[KM]B.*$| PDF$/i, '').slice(0, 200);
  const file = uriDecoded(new URL(url).pathname.split('/').pop() ?? '').replace(/\.pdf$/i, '');
  return file.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
}

// A budget volume's link has the department's name alone, so its year and what it is are added.
function reportTitle(said: string, url: string, site: Site): string {
  const title = said.replace(/ \(PDF\)$/i, '').replace(/& amp;/gi, '&').replace(/\bAdm\b/, 'Administrative').replace(/\b(20\d{2}) (\d{2})$/, '$1-$2');
  if (!site.kinds?.includes('budget') || periodOf({ title })) return title;
  const period = periodInAddress(url);
  if (!period) return title;
  return /budget|grants/i.test(title) ? `${title} ${period}` : `${title}: budget volume, ${period}`;
}
const editionOf = ({ url, text }: Link) => periodInAddress(url) ?? periodOf({ title: `${text} ${uriDecoded(url).replace(/_/g, ' ')}` });

const idOf = (prefix: string, url: string) => `${prefix}-${createHash('sha1').update(url).digest('hex').slice(0, 10)}`;
const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');

function release(url: string, { title, date, publishedOn }: Notice, today: string): Release {
  return {
    id: idOf('release', url),
    type: 'release',
    title: { te: null, en: title },
    text: `${title}. Published on ${date}.`,
    place: null,
    year: null,
    planned: null,
    spent: null,
    status: null,
    agency: null,
    publishedOn,
    source: { title, issuer: new URL(url).hostname, url, checkedOn: today, isDemo: false },
  };
}

const isPdf = (res: Response) => /pdf/i.test(res.headers.get('content-type') ?? '');
const fullText = (pages: Page[]) => pages.map((p) => p.text).join('\n');
// The same words in another file or at another address are one document.
const sameWords = (a: Page[], b: Page[]) => fullText(a).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') === fullText(b).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

type Content = { hash: string; pages: Page[]; ocr?: boolean; of?: number } | { skip: string };
type Readers = { read: typeof readPdf; ocr: typeof ocrPdf };
async function readDocument(res: Response, title: string, { read, ocr }: Readers, limits: Limits = {}): Promise<Content> {
  try {
    const bytes = await readBytes(res, limits);
    const hash = sha(bytes);
    const texts = await read(bytes, limits);
    const usable = usablePages(title, texts, limits);
    if (!('skip' in usable)) return { hash, pages: usable.pages, of: texts.length };
    if (!/scanned/.test(usable.skip)) return usable;
    const seen = usablePages(title, await ocr(bytes));
    return 'skip' in seen ? usable : { hash, pages: seen.pages, ocr: true };
  } catch (error) {
    return { skip: (error as Error).message.slice(0, 120) };
  }
}

// The words of a web page, or why it must not be kept.
export function readPage(html: string, title: string, common?: Set<string>): Content {
  const text = withoutContacts(pageText(html, common));
  if (text.length < SHORTEST_PAGE) return { skip: 'Too little text on the page (it may need a browser)' };
  if (listsPeople(title, text)) return { skip: 'Lists people' };
  if (!readable(text, { web: true })) return { skip: 'Text is not readable (letters broken in the file)' };
  return { hash: sha(text), pages: [{ page: 1, text }] };
}

// What the document says about itself. The site's own notice date wins over a date in the text.
function describe(title: string, url: string, pages: Page[], site: Site, publishedOn: string | null) {
  const text = fullText(pages);
  const dates = datesIn(text);
  const kind = kindOf(title, url);
  return {
    kind,
    family: familyOf({ title, kind, kinds: site.kinds }),
    period: periodOf({ title }),
    language: languageOf(text),
    jurisdiction: site.jurisdiction ?? (site.kb === 'ap' ? 'Andhra Pradesh' : 'India'),
    topics: topicsOf(`${title}\n${text.slice(0, 1500)}`),
    scheme: schemeOf(`${title}\n${text.slice(0, 300)}`),
    publishedOn: publishedOn ?? dates.publishedOn,
    effectiveOn: dates.effectiveOn,
    endsOn: dates.endsOn,
  };
}

// Said on the report: "3 of 97 pages". Nothing is said when the whole of it is held.
const keptOf = ({ pages, of }: { pages: Page[]; of?: number }) => (of && of > pages.length ? { pages: pages.length, of } : null);

// What a person should look at, if anything. Only "blocking" keeps the whole document out of answers.
function reviewOf(content: { pages: Page[]; ocr?: boolean }, kb: string, today: string, figuresChanged = false): Review | null {
  const reason = content.ocr ? 'ocr' : kb === 'ap' && usesFormerScheme(fullText(content.pages)) ? 'formerScheme' : figuresChanged ? 'figuresChanged' : null;
  return reason && { reason, since: today, blocking: reason === 'ocr' };
}

export const typeOf = (site: Site) => site.type ?? 'documents';
// Saved by hand from a page the collector cannot read as it is, so it is never replaced by a machine.
export const savedByHand = (doc: Pick<Doc, 'id'>) => !/^(?:file|page)-/.test(doc.id);

export async function update(
  state: State,
  watchlist: (string | Site)[],
  { get: fetcher = fetch as Get, now = new Date(), read = readPdf, ocr = ocrPdf, pause = undefined as number | undefined } = {},
): Promise<Required<State> & { superseded: Version[] }> {
  const get = politely(fetcher, pause);
  const stamp = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const today = stamp.slice(0, 10);
  const documents = [...(state.documents ?? [])];
  const seen = new Set([...(state.seen ?? []), ...documents.map((d) => d.url)]);
  const known = new Set(state.releases.map((r) => r.source.url));
  const skipped = { ...state.skipped };
  const sites = { ...state.sites };
  const failures = new Map((state.failures ?? []).map((f) => [f.url, f]));
  const candidates = { ...state.candidates };
  const robotsAllow = robotsFor(get);
  const fresh: Release[] = [];
  const changes: Change[] = [];
  const superseded: Version[] = [];
  let anyOk = false;

  const entries = watchlist.map((entry): Site => (typeof entry === 'string' ? { url: entry, kb: 'national' } : entry));
  const registered = new Set(entries.map((s) => new URL(s.url).hostname));

  const log = (kind: Change['kind'], doc: Doc, more = {}) =>
    changes.push({ on: stamp, kind, id: doc.id, title: doc.title, department: doc.department, url: doc.url, version: doc.version ?? 1, ...more });

  function fail(url: string, department: string, error: unknown): Failure {
    const before = failures.get(url);
    const failure = { url, department, error: reasonOf(error), attempts: (before?.attempts ?? 0) + 1, firstFailed: before?.firstFailed ?? stamp, lastFailed: stamp };
    failures.set(url, failure);
    return failure;
  }
  // A document that keeps failing is tried less and less often: after 6 hours, 12, 24, up to a week.
  const resting = (url: string) => {
    const f = failures.get(url);
    return !!f && f.attempts > 1 && now.getTime() - Date.parse(f.lastFailed) < Math.min(2 ** (f.attempts - 1) * 6 * 3_600_000, 7 * DAY) - 3_600_000;
  };

  const departmentFor = (site: Site, url: string, title: string) =>
    [title, url].flatMap((text) => Object.entries(site.departments ?? {}).filter(([pattern]) => new RegExp(pattern, 'i').test(text)))[0]?.[1] ?? site.department ?? 'none';

  // Keeps new words as the next version, and the old words in `superseded`.
  function replace(doc: Doc, content: { hash: string; pages: Page[]; ocr?: boolean; of?: number }, site: Site): void {
    const at = documents.indexOf(doc);
    failures.delete(doc.url);
    if (sameWords(doc.pages, content.pages)) {
      documents[at] = { ...doc, hash: content.hash, checkedOn: today, goneOn: null, review: doc.review?.reason === 'gone' ? null : doc.review ?? null };
      return;
    }
    const { id, title, url, publishedOn, checkedOn, hash, pages, version = 1, effectiveOn = null } = doc;
    superseded.push({ id, title, url, publishedOn, checkedOn, hash, pages, version, effectiveOn, replacedOn: today });
    const figuresChanged = !sameFigures(fullText(doc.pages), fullText(content.pages));
    const next: Doc = {
      ...doc,
      ...describe(doc.title, doc.url, content.pages, site, null),
      kept: keptOf(content), hash: content.hash, pages: content.pages, checkedOn: today, version: version + 1, changedOn: today, goneOn: null,
      review: reviewOf(content, doc.kb, today, figuresChanged),
    };
    documents[at] = next;
    log('changed', next, { figuresChanged });
  }

  function add(prefix: 'file' | 'page', url: string, title: string, content: { hash: string; pages: Page[]; ocr?: boolean; of?: number }, site: Site, publishedOn: string | null): void {
    const twin = documents.find((d) => d.hash === content.hash || sameWords(d.pages, content.pages));
    if (twin) {
      documents[documents.indexOf(twin)] = { ...twin, alsoAt: [...new Set([...(twin.alsoAt ?? []), url])] };
      skipped[url] = 'Same file as another link';
      return;
    }
    const host = new URL(url).hostname;
    const doc: Doc = {
      id: idOf(prefix, url), kb: site.kb, department: departmentFor(site, url, title), title,
      issuer: host.endsWith('s3waas.gov.in') ? new URL(site.url).hostname : host,
      url, checkedOn: today, firstSeenOn: today, changedOn: null, goneOn: null, version: 1, hash: content.hash, pages: content.pages,
      ...describe(title, url, content.pages, site, publishedOn),
      kept: keptOf(content),
      review: reviewOf(content, site.kb, today),
    };
    documents.unshift(doc);
    log('new', doc);
  }

  // Off-list official sites named on the pages we read. A person decides whether to add them.
  function noteCandidates(html: string, from: string): void {
    for (const { url } of anchors(html, from)) {
      const { hostname, protocol } = new URL(url);
      if (/^https?:$/.test(protocol) && /\.ap\.(gov|nic)\.in$/.test(hostname) && !registered.has(hostname)) {
        candidates[hostname] ??= { firstSeen: today, seenOn: from };
      }
    }
  }

  // One web page of an official site, kept as its own document.
  async function visitPage(link: Link, site: Site, list?: { title: string; lines: Set<string> }, body?: string): Promise<void> {
    let html = body;
    if (html === undefined) {
      const res = await open(link.url, get);
      if (isPdf(res)) return void (await res.body?.cancel());
      html = await res.text();
    }
    // Some sites give every page the site's own name, so the address says what it is about.
    const own = pageTitle(html);
    const stated = site.heading && pageText(html, list?.lines).match(new RegExp(site.heading, 'im'))?.[0].trim();
    const title = stated || (site.title ?? (own && own !== list?.title ? own : list ? `${site.name}: ${titleOf({ ...link, text: '' }).toLowerCase()}` : titleOf(link)));
    const content = readPage(html, title, list?.lines);
    const before = documents.find((d) => d.url === link.url);
    if ('skip' in content) {
      skipped[link.url] = before ? `Kept the earlier text: ${content.skip}` : content.skip;
      return;
    }
    delete skipped[link.url];
    if (!before) add('page', link.url, title, content, site, null);
    else if (!savedByHand(before)) replace(before, content, site);
  }

  // Returns the notice it stated, if any. A document that fails is noted and does not stop the site.
  async function visit(link: Link, site: Site): Promise<void> {
    let notice = link.row ? statedInRow(link.row) : null;
    let url = link.url;
    let res = await open(url, get);
    if (!isPdf(res)) {
      const html = await res.text();
      notice = stated(html);
      const pdf = links(html, url).find((l) => /\.pdf($|\?)/i.test(l.url));
      if (notice && !known.has(link.url)) fresh.push(release(link.url, notice, today));
      if (!notice || !pdf || seen.has(pdf.url)) return;
      if (!(await robotsAllow(pdf.url))) return void (skipped[pdf.url] = 'Blocked by robots.txt');
      url = pdf.url;
      seen.add(url);
      res = await open(url, get);
      if (!isPdf(res)) return void (skipped[url] = 'Not a PDF');
    }
    const title = notice?.title ?? reportTitle(titleOf(link, site.kinds?.includes('budget') ? 5 : 12), url, site);
    const content = await readDocument(res, title, { read, ocr }, site);
    if ('skip' in content) return void (skipped[url] = content.skip);
    add('file', url, title, content, site, notice?.publishedOn ?? null);
  }

  async function visitEach(found: Link[], site: Site, one: (link: Link) => Promise<void>): Promise<void> {
    for (const link of found) {
      try {
        if (await robotsAllow(link.url)) await one(link);
        else skipped[link.url] = 'Blocked by robots.txt';
        seen.add(link.url);
        failures.delete(link.url);
      } catch (error) {
        // Not marked as seen, so a later run tries again.
        fail(link.url, departmentFor(site, link.url, link.text), error);
        skipped[link.url] = `${reasonOf(error)} (will try again)`;
      }
    }
  }

  async function visitSite(site: Site): Promise<void> {
    if (!(await robotsAllow(site.url))) throw new Error('Blocked by robots.txt');
    const html = await (await open(site.url, get)).text();
    noteCandidates(html, site.url);
    const type = typeOf(site);
    if (type === 'page') {
      await visitPage({ url: site.url, text: site.name ?? '', row: '' }, site, undefined, html);
      if (!documents.some((d) => d.url === site.url || d.alsoAt?.includes(site.url))) throw new Error(skipped[site.url] ?? 'Nothing could be read from the page');
      return;
    }
    if (type === 'pages') {
      const follow = new RegExp(site.follow ?? '.', 'i');
      const here = new URL(site.url).hostname;
      const found = anchors(html, site.url).filter((l) => allowed(l.url) && new URL(l.url).hostname === here && l.url !== site.url && follow.test(l.url));
      if (!found.length) throw new Error('No matching pages linked from the page');
      const list = { title: pageTitle(html), lines: new Set<string>(pageText(html).split('\n')) };
      const done = new Set(documents.filter((d) => d.checkedOn === today).map((d) => d.url));
      await visitEach(found.filter((l) => !done.has(l.url) && !resting(l.url)).slice(0, site.max ?? 10), site, (link) => visitPage(link, site, list));
      return;
    }
    const wanted = site.match ? new RegExp(site.match, 'i') : null;
    const all = links(html, site.url).filter((l) => {
      const row = l.row ? words(l.row) : '';
      return !wanted || wanted.test(uriDecoded(l.url)) || wanted.test(l.text) || wanted.test(row);
    });
    if (!all.length) throw new Error('No document links found on the page');
    const editions = [...new Set(all.map(editionOf))].filter(Boolean).sort().slice(-(site.newest ?? Infinity));
    const current = site.newest ? all.filter((l) => editions.includes(editionOf(l))) : all;
    await visitEach(current.filter((l) => !seen.has(l.url) && !resting(l.url)).slice(0, site.max ?? 5), site, (link) => visit(link, site));
  }

  const automatic = entries.filter((s) => typeOf(s) !== 'manual');
  await Promise.all(automatic.map(async (site) => {
    try {
      await visitSite(site);
      sites[site.url] = { lastSuccess: stamp, error: null, lastTried: stamp, failures: 0 };
      anyOk = true;
    } catch (error) {
      const before = sites[site.url];
      sites[site.url] = { lastSuccess: before?.lastSuccess ?? null, error: reasonOf(error), lastTried: stamp, failures: (before?.failures ?? 0) + 1 };
    }
  }));

  // An office can replace a file at the same address, so the oldest ones are read again.
  const old = new Date(now.getTime() - RECHECK_DAYS * DAY).toISOString().slice(0, 10);
  const siteOf = (doc: Doc): Site =>
    entries.find((s) => s.url === doc.url) ??
    // The source whose own pattern takes this file, before any other source on the same site.
    entries.find((s) => s.kb === doc.kb && s.match && new URL(s.url).hostname === doc.issuer && [uriDecoded(doc.url), doc.title].some((text) => new RegExp(s.match!, 'i').test(text))) ??
    entries.find((s) => s.kb === doc.kb && new URL(s.url).hostname === doc.issuer) ?? { url: doc.url, kb: doc.kb, department: doc.department };
  const due = documents.filter((d) => !savedByHand(d) && d.checkedOn < old && !resting(d.url)).sort((a, b) => a.checkedOn.localeCompare(b.checkedOn)).slice(0, RECHECKS_PER_RUN);
  await Promise.all(due.map(async (doc) => {
    try {
      if (!(await robotsAllow(doc.url))) return;
      const res = await open(doc.url, get);
      const content = doc.id.startsWith('page-') ? readPage(await res.text(), doc.title) : await readDocument(res, doc.title, { read, ocr }, siteOf(doc));
      if ('skip' in content) skipped[doc.url] = `Kept the earlier text: ${content.skip}`;
      else {
        delete skipped[doc.url];
        replace(doc, content, siteOf(doc));
      }
    } catch (error) {
      const { attempts } = fail(doc.url, doc.department, error);
      skipped[doc.url] = `Kept the earlier text: ${reasonOf(error)}`;
      if (error instanceof HttpError && [404, 410].includes(error.status) && attempts >= GONE_AFTER && !doc.goneOn) {
        const gone: Doc = { ...doc, goneOn: today, review: { reason: 'gone', since: today, blocking: true } };
        documents[documents.indexOf(doc)] = gone;
        log('gone', gone);
      }
    }
  }));

  for (const doc of documents) if (!skipped[doc.url]?.startsWith('Kept')) delete skipped[doc.url];
  const run: Run = {
    at: stamp, sites: automatic.length, failed: automatic.filter((s) => sites[s.url]?.error).length,
    added: changes.filter((c) => c.kind === 'new').length, changed: changes.filter((c) => c.kind === 'changed').length, gone: changes.filter((c) => c.kind === 'gone').length,
  };
  const listed = new Set(entries.map((s) => s.url));
  return {
    lastUpdated: anyOk ? stamp : state.lastUpdated,
    releases: [...fresh, ...state.releases].slice(0, 60),
    documents: documents.slice(0, MAX_DOCUMENTS),
    seen: [...seen].slice(-2000),
    skipped: Object.fromEntries(Object.entries(skipped).slice(-300)),
    sites: Object.fromEntries(Object.entries(sites).filter(([url]) => listed.has(url))),
    failures: [...failures.values()].slice(-300),
    changes: [...changes.reverse(), ...(state.changes ?? [])].slice(0, 200),
    runs: [run, ...(state.runs ?? [])].slice(0, 30),
    candidates: Object.fromEntries(Object.entries(candidates).filter(([host]) => !registered.has(host)).slice(0, 150)),
    superseded,
  };
}

// What the knowledge base gets. The heading of each page is all a retrieved passage may show.
export function toMarkdown(doc: Doc): string {
  const about = [
    `- Source: ${doc.url}`,
    `- Issued by: ${doc.issuer}`,
    `- Published on: ${doc.publishedOn ?? 'not stated'}`,
    `- Covers: ${doc.kb === 'ap' ? 'Andhra Pradesh' : 'India (central government)'}`,
  ].join('\n');
  return [`# ${doc.title}`, about, ...doc.pages.map((p) => `## ${doc.title}, page ${p.page}\n\n${p.text}`)].join('\n\n') + '\n';
}

export const inboxFile = (doc: Doc) =>
  `${doc.kb === 'national' ? 'national/' : ''}${doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)}-${doc.id.slice(-10)}.md`;

// The earlier versions of one document, newest first, with the ones just replaced added.
export const withVersions = (before: Version[], replaced: Version[]): Version[] =>
  [...replaced, ...before].filter((v, i, all) => all.findIndex((o) => o.version === v.version) === i).sort((a, b) => b.version - a.version);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const data = (name: string) => new URL(`../data/${name}`, import.meta.url);
  const readData = (name: string, missing?: unknown) => (missing !== undefined && !existsSync(data(name)) ? missing : JSON.parse(readFileSync(data(name), 'utf8')));
  const write = (name: string, value: unknown) => writeFileSync(data(name), JSON.stringify(value, null, 1) + '\n');
  const before = { ...readData('updates.json'), documents: readData('documents.json', []) };
  // "node scripts/updateReleases.mts acb|cdma" reads only the sources whose address matches.
  const only = process.argv[2] && new RegExp(process.argv[2]);
  const registry: Site[] = readData('watchlist.json');
  const chosen = only ? registry.map((s) => (only.test(s.url) ? s : { ...s, type: 'manual' as const })) : registry;
  const { documents, superseded, ...updates } = await update(before, chosen);
  write('updates.json', updates);
  write('documents.json', documents);
  mkdirSync(data('versions/'), { recursive: true });
  for (const id of new Set(superseded.map((v) => v.id))) {
    const file = `versions/${id}.json`;
    write(file, withVersions(readData(file, []) as Version[], superseded.filter((v) => v.id === id)));
  }
  mkdirSync(data('inbox/national/'), { recursive: true });
  // Text a person still has to check does not go to the phone agent's knowledge base.
  for (const doc of documents) if (!doc.review?.blocking) writeFileSync(data(`inbox/${inboxFile(doc)}`), toMarkdown(doc));
  for (const [site, s] of Object.entries(updates.sites)) if (!only || only.test(site)) console.log(site, s.error ?? 'ok');
  for (const [url, reason] of Object.entries(updates.skipped)) console.log('skipped', url, '-', reason);
  console.log(updates.runs[0]);
  console.log(`${updates.releases.length} releases, ${documents.length} documents saved`);
  process.exit(0);
}
