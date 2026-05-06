// server.js  –  Student Coding Tracker Backend
require('dotenv').config();

const express  = require('express');
const cors     = require('cors');
const path     = require('path');
const cron     = require('node-cron');
const { syncAll } = require('./fetchers/syncStudent');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// Serve frontend static files from ../frontend
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/students',    require('./routes/students'));
app.use('/api/leaderboard', require('./routes/leaderboard'));
app.use('/api/admin',       require('./routes/admin'));

// ── Health check ────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Catch-all: serve frontend SPA ──────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// ── Scheduled sync (default every 6 hours) ─────────────────────────────────
const cronExpr = process.env.CRON_SCHEDULE || '0 */6 * * *';
cron.schedule(cronExpr, () => {
  console.log(`\n⏰  Cron triggered (${new Date().toLocaleString()})`);
  syncAll().catch(console.error);
});
console.log(`📅  Auto-sync scheduled: "${cronExpr}"`);

// ── Start ───────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀  Server running → http://localhost:${PORT}`);
  console.log(`📊  API base       → http://localhost:${PORT}/api\n`);
});
