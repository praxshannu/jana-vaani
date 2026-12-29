const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export const json = (body, status = 200) => Response.json(body, { status, headers: CORS });
export const badRequest = () => json({ error: 'badRequest' }, 400);

// A Vercel Function that answers one method, plus CORS preflight.
export const route = (method, handle) => ({
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== method) return json({ error: 'badRequest' }, 405);
    return handle(request);
  },
});
