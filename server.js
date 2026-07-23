'use strict';

const path = require('path');
const fs = require('fs');
const express = require('express');
const Database = require('better-sqlite3');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'deepdrift.db');

// --- database -------------------------------------------------------------
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS scores (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    score      INTEGER NOT NULL,
    level      INTEGER NOT NULL DEFAULT 1,
    device_id  TEXT,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_scores_rank ON scores(score DESC, id ASC);
`);

// Migrate databases created before device_id existed.
const hasDevice = db.prepare('PRAGMA table_info(scores)').all().some(c => c.name === 'device_id');
if (!hasDevice) db.exec('ALTER TABLE scores ADD COLUMN device_id TEXT');
// One row per device. SQLite treats NULLs as distinct, so legacy device-less rows coexist.
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_scores_device ON scores(device_id)');

const insertScore = db.prepare('INSERT INTO scores (name, score, level) VALUES (?, ?, ?)');
// Keep a device's best score: update only lifts the score, always refreshes the name.
const upsertScore = db.prepare(`
  INSERT INTO scores (name, score, level, device_id)
  VALUES (@name, @score, @level, @device)
  ON CONFLICT(device_id) DO UPDATE SET
    name       = excluded.name,
    level      = CASE WHEN excluded.score > scores.score THEN excluded.level ELSE scores.level END,
    created_at = CASE WHEN excluded.score > scores.score THEN datetime('now') ELSE scores.created_at END,
    score      = MAX(scores.score, excluded.score)
`);
const getByDevice = db.prepare('SELECT id, name, score, level FROM scores WHERE device_id = ?');
const topScores   = db.prepare('SELECT id, name, score, level FROM scores ORDER BY score DESC, id ASC LIMIT ?');
// A row outranks another with a higher score, or an equal score submitted earlier (smaller id).
const rankOf      = db.prepare('SELECT COUNT(*) AS c FROM scores WHERE score > ? OR (score = ? AND id < ?)');

// --- naive per-IP write rate limit ---------------------------------------
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now(), windowMs = 10_000, max = 6;
  const rec = hits.get(ip) || { t: now, n: 0 };
  if (now - rec.t > windowMs) { rec.t = now; rec.n = 0; }
  rec.n += 1;
  hits.set(ip, rec);
  return rec.n > max;
}

// --- app ------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true); // behind Coolify's Traefik proxy
app.use(express.json({ limit: '4kb' }));

app.get('/healthz', (_req, res) => res.type('text').send('ok'));

app.get('/api/scores', (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  res.json({ scores: topScores.all(limit) });
});

app.post('/api/scores', (req, res) => {
  const ip = (req.ip || '').toString();
  if (rateLimited(ip)) return res.status(429).json({ error: 'Too many submissions, slow down.' });

  const body = req.body || {};
  const score = Number(body.score);
  let level = Number(body.level);

  if (!Number.isInteger(score) || score < 0 || score > 100000) {
    return res.status(400).json({ error: 'Invalid score.' });
  }
  level = Number.isInteger(level) && level > 0 && level < 10000 ? level : 1;

  // Keep letters/numbers/spaces and a few marks; collapse everything else.
  const name = String(body.name ?? '')
    .replace(/[^\p{L}\p{N} _.\-]/gu, '')
    .trim()
    .slice(0, 16) || 'anon';

  // Opaque per-device id from the browser; only safe chars, capped length.
  const device = (typeof body.device === 'string'
    ? body.device.replace(/[^\w.\-]/g, '').slice(0, 64)
    : '') || null;

  let row;
  if (device) {
    upsertScore.run({ name, score, level, device });
    row = getByDevice.get(device);            // may hold a previous, higher best
  } else {
    const info = insertScore.run(name, score, level);
    row = { id: Number(info.lastInsertRowid), name, score, level };
  }

  const rank = rankOf.get(row.score, row.score, row.id).c + 1;
  res.status(201).json({ id: row.id, rank, name: row.name, score: row.score, level: row.level });
});

// --- static game ----------------------------------------------------------
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Crappybird listening on :${PORT}  (db: ${DB_PATH})`);
});
