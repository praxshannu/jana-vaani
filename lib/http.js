const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export const json = (body, status = 200) => Response.json(body, { status, headers: CORS });
export const badRequest = () => json({ error: 'badRequest' }, 400);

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

// A Vercel Function that answers one method, plus CORS preflight.
export const route = (method, handle) => ({
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (tooMany(request)) return json({ error: 'tooManyRequests' }, 429);
    if (request.method !== method) return json({ error: 'badRequest' }, 405);
    return handle(request);
  },
});
