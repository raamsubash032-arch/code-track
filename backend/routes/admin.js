// routes/admin.js  —  Admin/system management endpoints
// Access at /api/admin/...
// In production: protect with a secret key middleware

const express  = require('express');
const router   = express.Router();
const db       = require('../db');
const { syncAll } = require('../fetchers/syncStudent');

// ── Simple secret-key guard (add ADMIN_KEY to .env) ───────────────────────
router.use((req, res, next) => {
  const key = req.headers['x-admin-key'] || req.query.key;
  if (process.env.ADMIN_KEY && key !== process.env.ADMIN_KEY) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  next();
});

// ── GET /api/admin/overview  – full system stats ───────────────────────────
router.get('/overview', async (req, res) => {
  try {
    const [[students]]  = await db.query('SELECT COUNT(*) AS n FROM students');
    const [[statsRows]] = await db.query('SELECT COUNT(*) AS n FROM coding_stats');
    const [[contests]]  = await db.query('SELECT COUNT(*) AS n FROM contest_history');
    const [[snaps]]     = await db.query('SELECT COUNT(*) AS n FROM leaderboard_snapshots');

    const [platBreak] = await db.query(`
      SELECT platform,
             COUNT(*)              AS students,
             SUM(problems_solved)  AS total_solved,
             AVG(contest_rating)   AS avg_rating,
             MAX(last_fetched)     AS last_sync
      FROM coding_stats GROUP BY platform
    `);

    const [[oldest]] = await db.query(`
      SELECT MIN(last_fetched) AS oldest FROM coding_stats
    `);

    res.json({
      success: true,
      data: {
        counts: {
          students:   students.n,
          stat_rows:  statsRows.n,
          contests:   contests.n,
          snapshots:  snaps.n,
        },
        platforms:     platBreak,
        oldest_sync:   oldest.oldest,
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/admin/export  – export all data as JSON ──────────────────────
router.get('/export', async (req, res) => {
  try {
    const [students] = await db.query('SELECT * FROM students');
    const [stats]    = await db.query('SELECT * FROM coding_stats');
    const [lb]       = await db.query(
      'SELECT * FROM leaderboard_snapshots ORDER BY snapshot_date DESC LIMIT 500'
    );

    res.json({
      exported_at: new Date().toISOString(),
      students,
      coding_stats: stats,
      leaderboard_snapshots: lb,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/admin/export/csv  – export student list as CSV ───────────────
router.get('/export/csv', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT s.roll_number, s.name, s.email, s.department, s.year,
             s.leetcode_un, s.codeforces_un, s.codechef_un, s.hackerrank_un, s.skillrack_id,
             COALESCE(ls.total_score, 0) AS total_score
      FROM students s
      LEFT JOIN leaderboard_snapshots ls
             ON ls.student_id = s.id AND ls.snapshot_date = CURDATE()
      ORDER BY total_score DESC
    `);

    const headers = Object.keys(rows[0] || {}).join(',');
    const body = rows.map(r =>
      Object.values(r).map(v => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',')
    ).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="students_export.csv"');
    res.send(headers + '\n' + body);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/admin/sync  – trigger full sync ─────────────────────────────
router.post('/sync', (req, res) => {
  syncAll().catch(console.error);
  res.json({ success: true, message: 'Full sync started in background' });
});

// ── DELETE /api/admin/stats/stale  – delete stats older than N days ────────
router.delete('/stats/stale', async (req, res) => {
  const days = parseInt(req.query.days) || 30;
  try {
    const [result] = await db.query(
      'DELETE FROM coding_stats WHERE last_fetched < NOW() - INTERVAL ? DAY',
      [days]
    );
    res.json({ success: true, deleted: result.affectedRows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PUT /api/admin/students/:rollNumber/stats  – manual stat override ──────
// Useful when a platform is down and you want to set data manually
router.put('/students/:rollNumber/stats', async (req, res) => {
  const { platform, problems_solved, contest_rating, global_rank, badges, streak } = req.body;
  if (!platform) return res.status(400).json({ success: false, message: 'platform required' });

  try {
    const [[student]] = await db.query(
      'SELECT id FROM students WHERE roll_number=?', [req.params.rollNumber]
    );
    if (!student) return res.status(404).json({ success: false, message: 'Not found' });

    await db.query(`
      INSERT INTO coding_stats
        (student_id, platform, problems_solved, contest_rating, global_rank, badges, streak, last_fetched)
      VALUES (?,?,?,?,?,?,?,NOW())
      ON DUPLICATE KEY UPDATE
        problems_solved = VALUES(problems_solved),
        contest_rating  = VALUES(contest_rating),
        global_rank     = VALUES(global_rank),
        badges          = VALUES(badges),
        streak          = VALUES(streak),
        last_fetched    = NOW()
    `, [student.id, platform, problems_solved||0, contest_rating||0,
        global_rank||0, badges||0, streak||0]);

    res.json({ success: true, message: 'Stats updated manually' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/admin/logs/sync  – last sync summary from leaderboard ─────────
router.get('/logs/sync', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT s.roll_number, s.name,
             cs.platform, cs.last_fetched,
             cs.problems_solved, cs.contest_rating
      FROM coding_stats cs
      JOIN students s ON s.id = cs.student_id
      ORDER BY cs.last_fetched DESC
      LIMIT 100
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
