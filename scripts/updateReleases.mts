// Reads the watch list and saves what is new (PRD section 7, DECISIONS.md):
//   data/updates.json    title, publish date and link of each notice
//   data/documents.json  the text of each document, page by page
//   data/inbox/          the same text as Markdown, for the Sarvam knowledge bases
// No AI is used, so nothing can be added to what the page or PDF says.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { readBytes, readPdf, usablePages, type Page } from './readDocument.mts';

type Release = { id: string; publishedOn?: string | null; source: { url: string; checkedOn: string; [key: string]: unknown }; [key: string]: unknown };
export type Doc = {
  id: string; kb: 'ap' | 'national'; department: string; title: string; publishedOn: string | null;
  issuer: string; url: string; checkedOn: string; hash: string; pages: Page[];
};
type Site = { url: string; kb: 'ap' | 'national'; department?: string; match?: string; max?: number };
type State = {
  lastUpdated: string | null; releases: Release[]; documents?: Doc[]; seen?: string[]; skipped?: Record<string, string>;
  sites?: Record<string, { lastSuccess: string | null; error: string | null }>;
};
type Get = (url: string, init?: RequestInit) => Promise<Response>;
type Link = { url: string; text: string; row: string };
type Notice = { title: string; date: string; publishedOn: string };

const TIMEOUT_MS = 30_000;
const RECHECK_DAYS = 7;
const RECHECKS_PER_RUN = 5;

export function allowed(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /\.(gov|nic)\.in$/.test(u.hostname);
  } catch {
    return false;
  }
}

class HttpError extends Error {
  status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

// Follows redirects by hand so a page can never send us outside the allowed hosts.
async function open(url: string, get: Get): Promise<Response> {
  for (let hop = 0; hop < 5; hop++) {
    if (!allowed(url)) throw new Error(`Host not allowed: ${url}`);
    const res = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      url = new URL(next, url).href;
      continue;
    }
    if (!res.ok) throw new HttpError(res.status);
    return res;
  }
  throw new Error('Too many redirects');
}

// "*" stands for anything and a final "$" for the end of the address.
const rule = (path: string) =>
  new RegExp('^' + path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$'));

export function robotsRules(text: string): (path: string) => boolean {
  const rules: { allow: boolean; path: string }[] = [];
  let applies = false;
  let inAgents = false;
  for (const line of text.split('\n')) {
    const [, key, value] = line.match(/^\s*([a-z-]+)\s*:\s*([^#]*)/i) ?? [];
    if (!key) continue;
    if (key.toLowerCase() === 'user-agent') {
      applies = (inAgents && applies) || value.trim() === '*';
      inAgents = true;
      continue;
    }
    inAgents = false;
    if (applies && /^(dis)?allow$/i.test(key) && value.trim()) rules.push({ allow: key.toLowerCase() === 'allow', path: value.trim() });
  }
  // The longest matching rule wins, and allow wins a tie.
  return (path) => {
    const best = rules.filter((r) => rule(r.path).test(path)).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0];
    return best?.allow ?? true;
  };
}

// One robots.txt per host per run. No file means no rules. A file we could not read means we stay away.
function robotsFor(get: Get) {
  const hosts = new Map<string, Promise<(path: string) => boolean>>();
  return async (url: string): Promise<boolean> => {
    const u = new URL(url);
    if (!hosts.has(u.origin)) {
      hosts.set(u.origin, open(`${u.origin}/robots.txt`, get).then(async (r) => robotsRules(await r.text()), (error) => {
        if (error instanceof HttpError && error.status >= 400 && error.status < 500) return () => true;
        const { cause, message } = error as Error & { cause?: { code?: string } };
        throw new Error(`robots.txt could not be read: ${cause?.code ?? message}`);
      }));
    }
    return (await hosts.get(u.origin)!)(u.pathname + u.search);
  };
}

const decode = (s: string) =>
  s
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const words = (html: string) => decode(html.replace(/<[^>]+>/g, ' '));

// RSS items, or else the document links on an HTML page, each with its own text and table row.
function links(body: string, base: string): Link[] {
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

// The link text, or the file name when the link only says "Fees" or "Download".
function titleOf({ url, text }: Link): string {
  if (text.length >= 12) return text.replace(/^\d+\. /, '').replace(/\s*(?:PDF)?\s*[\d.]+ ?[KM]B.*$| PDF$/i, '');
  const file = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '').replace(/\.pdf$/i, '');
  return file.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
}

const idOf = (prefix: string, url: string) => `${prefix}-${createHash('sha1').update(url).digest('hex').slice(0, 10)}`;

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

type Pdf = { hash: string; pages: Page[] } | { skip: string };
async function readDocument(res: Response, title: string, read: typeof readPdf): Promise<Pdf> {
  try {
    const bytes = await readBytes(res);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const usable = usablePages(title, await read(bytes));
    return 'skip' in usable ? usable : { hash, pages: usable.pages };
  } catch (error) {
    return { skip: (error as Error).message.slice(0, 120) };
  }
}

export async function update(
  state: State,
  watchlist: (string | Site)[],
  { get = fetch as Get, now = new Date(), read = readPdf } = {},
): Promise<Required<State>> {
  const stamp = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const today = stamp.slice(0, 10);
  const documents = [...(state.documents ?? [])];
  const seen = new Set([...(state.seen ?? []), ...documents.map((d) => d.url)]);
  const known = new Set(state.releases.map((r) => r.source.url));
  const skipped = { ...state.skipped };
  const sites = { ...state.sites };
  const robotsAllow = robotsFor(get);
  const fresh: Release[] = [];
  let anyOk = false;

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
    const title = notice?.title ?? titleOf(link);
    const content = await readDocument(res, title, read);
    if ('skip' in content) return void (skipped[url] = content.skip);
    if (documents.some((d) => d.hash === content.hash)) return void (skipped[url] = 'Same file as another link');
    documents.unshift({
      id: idOf('file', url), kb: site.kb, department: site.department ?? 'none', title,
      publishedOn: notice?.publishedOn ?? null, issuer: new URL(url).hostname.endsWith('s3waas.gov.in') ? new URL(site.url).hostname : new URL(url).hostname,
      url, checkedOn: today, ...content,
    });
  }

  await Promise.all(watchlist.map(async (entry) => {
    const site: Site = typeof entry === 'string' ? { url: entry, kb: 'national' } : entry;
    try {
      if (!(await robotsAllow(site.url))) throw new Error('Blocked by robots.txt');
      const wanted = site.match ? new RegExp(site.match, 'i') : null;
      const all = links(await (await open(site.url, get)).text(), site.url).filter((l) => {
        const row = l.row ? words(l.row) : '';
        return !wanted || wanted.test(decodeURI(l.url)) || wanted.test(l.text) || wanted.test(row);
      });
      if (!all.length) throw new Error('No document links found on the page');
      for (const link of all.filter((l) => !seen.has(l.url)).slice(0, site.max ?? 5)) {
        try {
          if (await robotsAllow(link.url)) await visit(link, site);
          else skipped[link.url] = 'Blocked by robots.txt';
          seen.add(link.url);
        } catch (error) {
          // Not marked as seen, so the next run tries again.
          skipped[link.url] = `${(error as Error).message} (will try again)`;
        }
      }
      sites[site.url] = { lastSuccess: stamp, error: null };
      anyOk = true;
    } catch (error) {
      sites[site.url] = { lastSuccess: sites[site.url]?.lastSuccess ?? null, error: (error as Error).message };
    }
  }));

  // An office can replace a file at the same address, so the oldest ones are read again.
  const old = new Date(now.getTime() - RECHECK_DAYS * 86_400_000).toISOString().slice(0, 10);
  const due = documents.filter((d) => d.checkedOn < old).sort((a, b) => a.checkedOn.localeCompare(b.checkedOn)).slice(0, RECHECKS_PER_RUN);
  await Promise.all(due.map(async (doc) => {
    try {
      if (!(await robotsAllow(doc.url))) return;
      const content = await readDocument(await open(doc.url, get), doc.title, read);
      if ('skip' in content) skipped[doc.url] = `Kept the earlier text: ${content.skip}`;
      else documents[documents.indexOf(doc)] = { ...doc, ...content, checkedOn: today };
    } catch (error) {
      skipped[doc.url] = `Kept the earlier text: ${(error as Error).message}`;
    }
  }));

  for (const doc of documents) if (!skipped[doc.url]?.startsWith('Kept')) delete skipped[doc.url];
  return {
    lastUpdated: anyOk ? stamp : state.lastUpdated,
    releases: [...fresh, ...state.releases].slice(0, 60),
    documents: documents.slice(0, 300),
    seen: [...seen].slice(-500),
    skipped: Object.fromEntries(Object.entries(skipped).slice(-200)),
    sites,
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

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const data = (name: string) => new URL(`../data/${name}`, import.meta.url);
  const read = (name: string) => JSON.parse(readFileSync(data(name), 'utf8'));
  const write = (name: string, value: unknown) => writeFileSync(data(name), JSON.stringify(value, null, 1) + '\n');
  const before = { ...read('updates.json'), documents: existsSync(data('documents.json')) ? read('documents.json') : [] };
  const { documents, ...updates } = await update(before, read('watchlist.json'));
  write('updates.json', updates);
  write('documents.json', documents);
  mkdirSync(data('inbox/national/'), { recursive: true });
  for (const doc of documents) writeFileSync(data(`inbox/${inboxFile(doc)}`), toMarkdown(doc));
  for (const [site, s] of Object.entries(updates.sites)) console.log(site, s.error ?? 'ok');
  for (const [url, reason] of Object.entries(updates.skipped)) console.log('skipped', url, '-', reason);
  console.log(`${updates.releases.length} releases, ${documents.length} documents saved`);
  process.exit(0);
}
