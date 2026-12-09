import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
dotenv.config({ path: path.join(projectRoot, '.env.local'), quiet: true });

const localDevPort = Number(process.env.LOCAL_DEV_PORT || 3000);
if (!Number.isInteger(localDevPort) || localDevPort < 1 || localDevPort > 65535) {
  throw new Error('LOCAL_DEV_PORT must be a valid port number');
}

const routeFiles = {
  '/api/payments/checkout': '../api/payments/checkout.mjs',
  '/api/payments/status': '../api/payments/status.mjs',
  '/api/webhooks/opay': '../api/webhooks/opay.mjs',
  '/api/webhooks/paystack': '../api/webhooks/paystack.mjs',
  '/api/webhooks/flutterwave': '../api/webhooks/flutterwave.mjs',
  '/api/quiz/access': '../api/quiz/access.mjs',
  '/api/quiz/catalog': '../api/quiz/catalog.mjs',
  '/api/quiz/past': '../api/quiz/past.mjs',
  '/api/quiz/ai': '../api/quiz/ai.mjs',
};

async function requestBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error('Request body is too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function handleApi(req, res, pathname) {
  try {
    const module = await import(new URL(routeFiles[pathname], import.meta.url));
    const method = req.method?.toUpperCase() || 'GET';
    const handler = module[method];
    if (typeof handler !== 'function') {
      res.writeHead(405, { Allow: Object.keys(module).filter(key => /^(GET|POST|PUT|PATCH|DELETE)$/.test(key)).join(', ') });
      res.end();
      return;
    }

    const body = method === 'GET' || method === 'HEAD' ? undefined : await requestBody(req);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
    }
    const url = new URL(req.url || '/', `http://localhost:${localDevPort}`);
    const request = new Request(url, { method, headers, body });
    const response = await handler(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error('Local API request failed:', error);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Local API request failed. Check the terminal for details.' }));
  }
}

let vite;
const httpServer = createHttpServer((req, res) => {
  const pathname = new URL(req.url || '/', `http://localhost:${localDevPort}`).pathname;
  if (Object.hasOwn(routeFiles, pathname)) {
    void handleApi(req, res, pathname);
    return;
  }
  vite.middlewares(req, res, () => {
    res.writeHead(404);
    res.end('Not found');
  });
});

vite = await createViteServer({
  root: projectRoot,
  appType: 'spa',
  server: { middlewareMode: true, hmr: { server: httpServer } },
});

httpServer.listen(localDevPort, '0.0.0.0', () => {
  console.log(`Full local app: http://localhost:${localDevPort}`);
  const requiredNames = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PAYMENT_RETURN_ORIGIN', 'PAYMENTS_ENABLED'];
  const missingNames = requiredNames.filter(name => !process.env[name]);
  if (missingNames.length) console.warn(`Payment configuration still needed: ${missingNames.join(', ')}`);
  const missingQuizNames = ['SUPABASE_SERVICE_ROLE_KEY', 'PAST_QUESTIONS_API_TOKEN']
    .filter(name => !process.env[name]);
  if (missingQuizNames.length) console.warn(`Quiz subjects cannot load until .env.local includes: ${missingQuizNames.join(', ')}`);
});

httpServer.on('error', async (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? `Port ${localDevPort} is in use. Stop the other server or set LOCAL_DEV_PORT to another port.`
    : error);
  await vite.close();
  process.exitCode = 1;
});

process.once('SIGINT', async () => {
  await vite.close();
  httpServer.close();
});
