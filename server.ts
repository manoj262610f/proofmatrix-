import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { handleApiRequest } from './shared/router.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  // Read raw body for /api/* routes so shared router handles exact 1 MB byte limits & malformed JSON
  app.all('/api/*', async (req, res) => {
    try {
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
      const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
      const fullUrl = `${protocol}://${host}${req.originalUrl}`;

      const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      const HARD_CAP = 1_500_000;

      if (hasBody) {
        await new Promise<void>((resolve, reject) => {
          req.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes <= HARD_CAP) {
              chunks.push(chunk);
            }
          });
          req.on('end', () => resolve());
          req.on('error', (err) => reject(err));
        });

        if (totalBytes > 1_048_576) {
          res.status(413).setHeader('Content-Type', 'application/json; charset=utf-8').send(
            JSON.stringify({
              error: 'Request body exceeds maximum allowed size of 1 MB.',
              code: 'PAYLOAD_TOO_LARGE',
            })
          );
          return;
        }
      }

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (v === undefined) continue;
        if (Array.isArray(v)) {
          for (const item of v) headers.append(k, item);
        } else {
          headers.set(k, v);
        }
      }

      const bodyBuffer = hasBody ? Buffer.concat(chunks) : undefined;
      const webRequest = new Request(fullUrl, {
        method: req.method,
        headers,
        body: hasBody && bodyBuffer ? new Uint8Array(bodyBuffer) : undefined,
      });

      const webResponse = await handleApiRequest(webRequest);
      res.status(webResponse.status);
      webResponse.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      const text = await webResponse.text();
      res.send(text);
    } catch (err) {
      console.error('API adapter error:', err);
      res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_ERROR' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PROOFMATRIX AI listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
