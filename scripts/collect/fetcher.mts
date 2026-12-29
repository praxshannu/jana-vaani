// Reads official websites politely: robots.txt, one request at a time for each host with a pause
// between them, and another try when a site blinks. Never leaves the allowed hosts.
import { robotsRules } from '../../lib/robots.js';

export { robotsRules };
export type Get = (url: string, init?: RequestInit) => Promise<Response>;

const TIMEOUT_MS = 30_000;
const PAUSE_MS = process.env.NODE_TEST_CONTEXT ? 0 : 1000;
const TRIES = 3;
// Says what is reading the site. It holds no name or address of ours.
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; JanaVaaniBot/1.0; public information reader)' };

export function allowed(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /\.(gov|nic)\.in$/.test(u.hostname);
  } catch {
    return false;
  }
}

export class HttpError extends Error {
  status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

// What went wrong, in one short line. Node hides the real reason in `cause`.
export const reasonOf = (error: unknown): string => {
  const { cause, message } = error as Error & { cause?: { code?: string } };
  return (cause?.code ?? message).slice(0, 160);
};

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
// A page that is not there will not appear on the next try. A busy or broken server might.
const worthRetrying = (error: unknown) => !(error instanceof HttpError) || error.status === 429 || error.status >= 500;

export function politely(get: Get, pause = PAUSE_MS): Get {
  const queues = new Map<string, Promise<unknown>>();
  const once: Get = (url, init) => {
    const host = new URL(url).host;
    const turn = (queues.get(host) ?? Promise.resolve()).then(() => get(url, init));
    queues.set(host, turn.catch(() => {}).then(() => wait(pause)));
    return turn;
  };
  return async (url, init) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await once(url, { ...init, headers: { ...HEADERS, ...init?.headers }, signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (res.status !== 429 && res.status < 500) return res;
        await res.body?.cancel();
        throw new HttpError(res.status);
      } catch (error) {
        const { code } = (error as { cause?: { code?: string } }).cause ?? {};
        // A name that does not exist or a bad certificate stays that way.
        if (attempt >= TRIES || !worthRetrying(error) || /ENOTFOUND|CERT|SIGNATURE/.test(code ?? '')) throw error;
        await wait(pause * 2 ** attempt);
      }
    }
  };
}

// Follows redirects by hand so a page can never send us outside the allowed hosts.
export async function open(url: string, get: Get): Promise<Response> {
  for (let hop = 0; hop < 5; hop++) {
    if (!allowed(url)) throw new Error(`Host not allowed: ${url}`);
    const res = await get(url, { redirect: 'manual' });
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      await res.body?.cancel();
      url = new URL(next, url).href;
      continue;
    }
    if (!res.ok) throw new HttpError(res.status);
    return res;
  }
  throw new Error('Too many redirects');
}

// A robots.txt that sends us to the home page or a "not found" page does not exist: null.
async function openRobots(url: string, get: Get): Promise<Response | null> {
  const res = await get(url, { redirect: 'manual' });
  const next = res.headers.get('location');
  const moved = res.status >= 300 && res.status < 400 && next ? new URL(next, url) : null;
  if (moved && moved.hostname === new URL(url).hostname && !/robots\.txt$/i.test(moved.pathname)) return null;
  return moved ? open(moved.href, get) : res.ok ? res : Promise.reject(new HttpError(res.status));
}

// One robots.txt per host per run. No file means no rules. A file we could not read means we stay away.
export function robotsFor(get: Get) {
  const hosts = new Map<string, Promise<(path: string) => boolean>>();
  return async (url: string): Promise<boolean> => {
    const u = new URL(url);
    if (!hosts.has(u.origin)) {
      hosts.set(u.origin, openRobots(`${u.origin}/robots.txt`, get).then(async (r) => (r ? robotsRules(await r.text()) : () => true), (error) => {
        if (error instanceof HttpError && error.status >= 400 && error.status < 500) return () => true;
        throw new Error(`robots.txt could not be read: ${reasonOf(error)}`);
      }));
    }
    return (await hosts.get(u.origin)!)(u.pathname + u.search);
  };
}
