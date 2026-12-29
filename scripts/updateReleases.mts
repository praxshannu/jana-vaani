// Reads the watch list and saves new notices to data/updates.json (PRD section 7): only the title,
// publish date and link that each page states. No AI, so nothing can be added to them.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

type Release = { id: string; publishedOn?: string | null; source: { url: string; checkedOn: string; [key: string]: unknown }; [key: string]: unknown };
type State = { lastUpdated: string | null; releases: Release[]; seen?: string[]; sites?: Record<string, { lastSuccess: string | null; error: string | null }> };
type Get = (url: string, init?: RequestInit) => Promise<Response>;

export function allowed(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /\.(gov|nic)\.in$/.test(u.hostname);
  } catch {
    return false;
  }
}

// Follows redirects by hand so a page can never send us outside the allowed hosts.
async function open(url: string, get: Get): Promise<Response> {
  for (let hop = 0; hop < 5; hop++) {
    if (!allowed(url)) throw new Error(`Host not allowed: ${url}`);
    const res = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      url = new URL(next, url).href;
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  }
  throw new Error('Too many redirects');
}

async function robotsAllow(url: string, get: Get): Promise<boolean> {
  const u = new URL(url);
  const text = await open(`${u.origin}/robots.txt`, get).then((r) => r.text()).catch(() => '');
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
    const path = value.trim().replace(/\*.*$/, '');
    if (applies && key.toLowerCase() === 'disallow' && path && (u.pathname + u.search).startsWith(path)) return false;
  }
  return true;
}

// RSS items, or else the document links on an HTML page.
function links(body: string, base: string): string[] {
  const found = body.includes('<item')
    ? [...body.matchAll(/<item[\s\S]*?<link>\s*(?:<!\[CDATA\[)?([^<\]]+)/g)].map((m) => m[1])
    : [...body.matchAll(/href=["']([^"']+)["']/g)].map((m) => m[1]).filter((h) => /\.pdf($|\?)|\/document\//i.test(h));
  return [...new Set(found.map((h) => new URL(h.trim().replace(/&amp;/g, '&'), base).href))].filter((h) => allowed(h) && h !== base);
}

const decode = (s: string) =>
  s
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

// What a notice page states about itself, or null when it has no title or publish date. The date
// must fill a table cell by itself, so a date written inside the title is never taken.
function stated(html: string): { title: string; date: string; publishedOn: string } | null {
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').split(' | ')[0];
  const cell = /Publish(?:ed)?\s*(?:Date|on)/i.test(html) && html.match(/<td[^>]*>\s*(\d{2})\/(\d{2})\/(20\d{2})\s*<\/td>/);
  if (!title || !cell) return null;
  const [, day, month, year] = cell;
  return { title, date: `${day}/${month}/${year}`, publishedOn: `${year}-${month}-${day}` };
}

function release(url: string, { title, date, publishedOn }: NonNullable<ReturnType<typeof stated>>, today: string): Release {
  return {
    id: `release-${createHash('sha1').update(url).digest('hex').slice(0, 10)}`,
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

export async function update(state: State, watchlist: string[], { get = fetch as Get, now = new Date() } = {}): Promise<State> {
  const stamp = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const seen = new Set([...(state.seen ?? []), ...state.releases.map((r) => r.source.url)]);
  const sites = { ...state.sites };
  const fresh: Release[] = [];
  let anyOk = false;
  for (const site of watchlist) {
    try {
      if (!(await robotsAllow(site, get))) throw new Error('Blocked by robots.txt');
      const all = links(await (await open(site, get)).text(), site);
      if (!all.length) throw new Error('No document links found on the page');
      const found = all.filter((u) => !seen.has(u)).slice(0, 5);
      for (const url of found) {
        if (!(await robotsAllow(url, get))) continue;
        const res = await open(url, get);
        // A PDF states no title or date of its own that code can read reliably.
        const notice = /pdf/i.test(res.headers.get('content-type') ?? '') ? null : stated(await res.text());
        if (notice) fresh.push(release(url, notice, stamp.slice(0, 10)));
        seen.add(url);
      }
      sites[site] = { lastSuccess: stamp, error: null };
      anyOk = true;
    } catch (error) {
      sites[site] = { lastSuccess: sites[site]?.lastSuccess ?? null, error: (error as Error).message };
    }
  }
  const releases = [...fresh, ...state.releases].slice(0, 60);
  return { lastUpdated: anyOk ? stamp : state.lastUpdated, releases, seen: [...seen].slice(-500), sites };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = new URL('../data/updates.json', import.meta.url);
  const read = (u: URL) => JSON.parse(readFileSync(u, 'utf8'));
  const next = await update(read(file), read(new URL('../data/watchlist.json', import.meta.url)));
  writeFileSync(file, JSON.stringify(next, null, 2) + '\n');
  for (const [site, s] of Object.entries(next.sites ?? {})) console.log(site, s.error ?? 'ok');
  console.log(`${next.releases.length} releases saved`);
}
