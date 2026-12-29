// Serves api/*.js from the Vite dev server, so the website and the backend run with one command.
// Vercel runs the same files in production. Restart `npm run dev` after editing api/ or lib/.
import { loadEnv } from 'vite';

const ROUTES = new Set(['health', 'ask', 'transcribe', 'speak', 'sources', 'reports']);

export async function apiMiddleware(req, res, next) {
  const name = req.url.match(/^\/api\/(\w+)(?:\?|$)/)?.[1];
  if (!ROUTES.has(name)) return next();
  try {
    // A full address: Vite runs a bundled copy of this file from a temporary folder.
    const { default: api } = await import(new URL(`../api/${name}.js`, import.meta.url).href);
    const parts = [];
    for await (const part of req) parts.push(part);
    const request = new Request(new URL(req.url, `http://${req.headers.host}`), {
      method: req.method,
      headers: req.headers,
      body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(parts),
    });
    const response = await api.fetch(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}

export const devApi = () => ({
  name: 'jana-vaani-dev-api',
  apply: 'serve',
  configureServer(server) {
    // Only the backend sees the key: Vite gives the page nothing that does not start with VITE_.
    const { SARVAM_API_KEY } = loadEnv(server.config.mode, server.config.root, 'SARVAM_');
    process.env.SARVAM_API_KEY ??= SARVAM_API_KEY ?? '';
    server.middlewares.use(apiMiddleware);
  },
});
