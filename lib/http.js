const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { ...CORS, ...headers } });
export const badRequest = () => json({ error: 'badRequest' }, 400);

// Far more than a question with its history needs.
const MAX_JSON = 200_000;

// The parsed body, or null when it is too big or not JSON.
export async function readJson(request) {
  try {
    const text = await request.text();
    return text.length > MAX_JSON ? null : JSON.parse(text);
  } catch {
    return null;
  }
}

// 30 requests a minute per IP. The count lives in this server instance only, so it is a
// safety net; a strict limit needs a Vercel Firewall rule.
const LIMIT = 30;
let minute = 0;
const hits = new Map();

function tooMany(request) {
  // Vercel sets these headers itself. Without them (tests, local runs) nothing is counted.
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0];
  if (!ip) return false;
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute) {
    minute = now;
    hits.clear();
  }
  hits.set(ip, (hits.get(ip) ?? 0) + 1);
  return hits.get(ip) > LIMIT;
}

// The count starts again at the next whole minute.
const secondsLeft = () => Math.ceil((60_000 - (Date.now() % 60_000)) / 1000);

// A Vercel Function that answers one method, plus CORS preflight.
export const route = (method, handle) => ({
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (tooMany(request)) return json({ error: 'tooManyRequests' }, 429, { 'Retry-After': String(secondsLeft()) });
    if (request.method !== method) return json({ error: 'badRequest' }, 405);
    try {
      return await handle(request);
    } catch (error) {
      console.error(error.message);
      return json({ error: 'serverError' }, 500);
    }
  },
});
