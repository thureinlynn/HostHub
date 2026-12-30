import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  handleHealth,
  handleLiveSearch,
  handleRewriteQuery,
  handleSummarizeResults,
} from './src/server/searchHandlers';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

function setNoStoreHeaders(res: express.Response): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
}

const KILL_SWITCH_SW = `/* HostHub Service Worker Reset */
self.addEventListener('install', function () {
  self.skipWaiting();
});
self.addEventListener('activate', function (event) {
  event.waitUntil(
    (async function () {
      try {
        var keys = await caches.keys();
        await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      } catch (e) {}
      try {
        await self.registration.unregister();
      } catch (e) {}
      try {
        var clientList = await self.clients.matchAll({ type: 'window' });
        clientList.forEach(function (client) {
          if (client.navigate) {
            client.navigate(client.url);
          }
        });
      } catch (e) {}
    })()
  );
});
`;

const REGISTER_SW_RESET = `/* HostHub legacy SW unregister helper */
try {
  if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    });
  }
  if ('caches' in window && window.caches.keys) {
    window.caches.keys().then(function (keys) {
      keys.forEach(function (k) { window.caches.delete(k); });
    });
  }
} catch (e) {}
`;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.set('etag', false);
  app.use(express.json({ limit: '2mb' }));

  // Serve self-unregistering Service Worker scripts so any device stuck on
  // a legacy Workbox PWA worker clears its cache and loads fresh content.
  app.get(['/sw.js', '/dev-sw.js', '/service-worker.js'], (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    setNoStoreHeaders(res);
    res.send(KILL_SWITCH_SW);
  });

  app.get('/registerSW.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    setNoStoreHeaders(res);
    res.send(REGISTER_SW_RESET);
  });

  app.get(/^\/workbox-[^/]+\.js$/, (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    setNoStoreHeaders(res);
    res.send('/* Legacy Workbox script retired */');
  });

  // Strict no-store + safe CORS headers for all /api endpoints across devices
  app.use('/api', (req, res, next) => {
    setNoStoreHeaders(res);
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (req, res) => {
    handleHealth(req, res);
  });

  app.post('/api/search', async (req, res) => {
    await handleLiveSearch(req, res);
  });

  app.post('/api/ai/rewrite-query', async (req, res) => {
    await handleRewriteQuery(req, res);
  });

  app.post('/api/ai/summarize', async (req, res) => {
    await handleSummarizeResults(req, res);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use(
    '/api',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (!err) {
        next();
        return;
      }
      const message = err instanceof Error ? err.message : 'Invalid API request.';
      res.status(400).json({ error: message });
    },
  );

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */',
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;',
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        setNoStoreHeaders(res);
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    // Prevent browsers or upstream proxies from caching dev HTML/modules across devices
    app.use((req, res, next) => {
      if (!req.path.startsWith('/api/') && !req.path.includes('/.vite/')) {
        const origSetHeader = res.setHeader.bind(res);
        res.setHeader = ((name: string, value: number | string | readonly string[]) => {
          const lower = name.toLowerCase();
          if (lower === 'etag') return res;
          if (lower === 'cache-control') {
            return origSetHeader(
              'Cache-Control',
              'no-store, no-cache, must-revalidate, proxy-revalidate',
            );
          }
          return origSetHeader(name, value);
        }) as typeof res.setHeader;
        setNoStoreHeaders(res);
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          etag: false,
          lastModified: false,
          setHeaders(res, filePath) {
            const normalized = filePath.replace(/\\/g, '/');
            if (normalized.includes('/assets/') && /\.[a-zA-Z0-9_-]{8,}\.(js|css|png|svg|woff2?)$/i.test(normalized)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else {
              setNoStoreHeaders(res);
            }
          },
        }),
      );
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found' });
          return;
        }
        setNoStoreHeaders(res);
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HostHub server listening on http://localhost:${PORT}`);
  });
}

startServer();
