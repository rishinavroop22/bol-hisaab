import express from 'express';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { llmStatus } from './config/index.js';
import understandRoutes from './routes/understand.js';
import entryRoutes from './routes/entries.js';
import employerRoutes from './routes/employers.js';
import profileRoutes from './routes/profile.js';
import statementRoutes, { statementPageRoute } from './routes/statements.js';
import demoRoutes from './routes/demo.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(compression());
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true, llm: llmStatus(), time: new Date().toISOString() }));
  app.use('/api', understandRoutes(db));
  app.use('/api', entryRoutes(db));
  app.use('/api', employerRoutes(db));
  app.use('/api', profileRoutes(db));
  app.use('/api', statementRoutes(db));
  app.use('/api', demoRoutes(db));
  app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));

  app.get('/s/:code', statementPageRoute(db));

  const pub = path.join(here, 'public');
  if (fs.existsSync(path.join(pub, 'index.html'))) {
    app.use(express.static(pub, { index: false, maxAge: '1h', setHeaders: noCacheShell }));
    app.get('*', (req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(pub, 'index.html'));
    });
  } else {
    app.get('*', (req, res) =>
      res.type('html').send('<h1>Bol Hisaab API is running</h1><p>Frontend not built. Run <code>npm --prefix web install && npm run build:web</code>, or use <code>docker compose up</code>.</p>'),
    );
  }

  app.use((err, req, res, next) => {
    console.error(err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({ error: err.type === 'entity.parse.failed' ? 'invalid JSON' : 'server error' });
  });
  return app;
}

function noCacheShell(res, file) {
  if (/(sw\.js|manifest\.webmanifest|index\.html)$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
  if (/[\\/]assets[\\/]/.test(file)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const dbFile = process.env.DB_PATH || path.join(ROOT, 'data', 'bolhisaab.db');
  const db = openDb(dbFile);
  if (process.env.DEMO_SEED_ON_EMPTY === '1') {
    // Public demo (render.yaml): start with demo data and put it back every hour,
    // so one visitor's test entries never confuse the next. Local `docker compose up` never sets this.
    const { seedDemo, resetAll } = await import('./routes/demo.js');
    const { todayISO } = await import('./nlu/dates.js');
    if (!db.prepare('SELECT 1 FROM entries LIMIT 1').get() && !db.prepare('SELECT 1 FROM profile').get()) {
      console.log('Empty database: loaded demo data', seedDemo(db, todayISO()));
    }
    const minutes = Number(process.env.DEMO_RESET_MINUTES) || 60;
    setInterval(() => {
      resetAll(db, { profile: true });
      console.log('Demo data reset', seedDemo(db, todayISO()));
    }, minutes * 60 * 1000).unref();
  }
  const port = Number(process.env.PORT) || 3000;
  const server = createApp(db).listen(port, '0.0.0.0', () => {
    console.log(`Bol Hisaab running on http://localhost:${port}  (LLM: ${llmStatus()}, db: ${dbFile})`);
  });
  const stop = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
