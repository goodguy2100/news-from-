// Runs the forum on a normal computer or server. On Cloudflare, worker.ts is used instead.
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from './server/app.ts';

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = buildApp();
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
    app.use(express.static(dist));
    app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BOB CEO FORUM server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BOB CEO FORUM server:', err);
  process.exit(1);
});
