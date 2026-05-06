// routes/leaderboard.js
const express = require('express');
const router  = express.Router();
const db      = require('../db');

// ── GET /api/leaderboard  – overall leaderboard ───────────────────────────
router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 60;
    const [rows] = await db.query(`
      SELECT
        s.id, s.name, s.roll_number, s.department, s.year,
        COALESCE(ls.total_score, 0) AS total_score
      FROM students s
      LEFT JOIN leaderboard_snapshots ls
             ON ls.student_id = s.id AND ls.snapshot_date = CURDATE()
      ORDER BY total_score DESC
      LIMIT ?
    `, [limit]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/leaderboard/:platform  – per-platform leaderboard ────────────
router.get('/:platform', async (req, res) => {
  const allowed = ['leetcode','codeforces','codechef','hackerrank','skillrack'];
  if (!allowed.includes(req.params.platform))
    return res.status(400).json({ success: false, message: 'Invalid platform' });

  try {
    const [rows] = await db.query(`
      SELECT
        s.name, s.roll_number, s.department,
        cs.problems_solved, cs.contest_rating, cs.global_rank,
        cs.badges, cs.streak, cs.last_fetched
      FROM coding_stats cs
      JOIN students s ON s.id = cs.student_id
      WHERE cs.platform = ?
      ORDER BY cs.contest_rating DESC
    `, [req.params.platform]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/leaderboard/history?days=7 ───────────────────────────────────
router.get('/trend/history', async (req, res) => {
  const days = parseInt(req.query.days) || 7;
  try {
    const [rows] = await db.query(`
      SELECT s.name, s.roll_number, ls.total_score, ls.snapshot_date
      FROM leaderboard_snapshots ls
      JOIN students s ON s.id = ls.student_id
      WHERE ls.snapshot_date >= CURDATE() - INTERVAL ? DAY
      ORDER BY ls.snapshot_date, ls.total_score DESC
    `, [days]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/leaderboard/stats/summary  – dashboard summary stats ─────────
router.get('/stats/summary', async (req, res) => {
  try {
    const [[totals]] = await db.query(`
      SELECT
        COUNT(DISTINCT s.id)                            AS total_students,
        COALESCE(SUM(cs.problems_solved), 0)            AS total_problems,
        COALESCE(MAX(cs.contest_rating), 0)             AS highest_rating,
        COALESCE(AVG(cs.contest_rating), 0)             AS avg_rating
      FROM students s
      LEFT JOIN coding_stats cs ON cs.student_id = s.id
    `);

    const [platformStats] = await db.query(`
      SELECT platform,
             COUNT(*)           AS students_count,
             SUM(problems_solved) AS total_solved,
             MAX(contest_rating)  AS max_rating,
             AVG(contest_rating)  AS avg_rating
      FROM coding_stats
      GROUP BY platform
    `);

    res.json({ success: true, data: { totals, platformStats } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
