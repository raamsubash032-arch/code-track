// routes/students.js
const express     = require('express');
const router      = express.Router();
const db          = require('../db');
const { syncStudent, syncAll } = require('../fetchers/syncStudent');

// ── GET /api/students  – list all students (with latest stats) ─────────────
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT s.*,
             ls.total_score,
             ls.snapshot_date
      FROM   students s
      LEFT JOIN leaderboard_snapshots ls
             ON ls.student_id = s.id
             AND ls.snapshot_date = CURDATE()
      ORDER BY ls.total_score DESC, s.name ASC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/students/search?q=… ──────────────────────────────────────────
router.get('/search', async (req, res) => {
  const q = `%${req.query.q || ''}%`;
  try {
    const [rows] = await db.query(
      `SELECT * FROM students
       WHERE name LIKE ? OR roll_number LIKE ?
       LIMIT 20`,
      [q, q]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /api/students/:rollNumber  – single student full profile ───────────
router.get('/:rollNumber', async (req, res) => {
  try {
    const [[student]] = await db.query(
      'SELECT * FROM students WHERE roll_number = ?',
      [req.params.rollNumber]
    );
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });

    const [stats] = await db.query(
      'SELECT * FROM coding_stats WHERE student_id = ?',
      [student.id]
    );

    const [contestHistory] = await db.query(
      `SELECT * FROM contest_history WHERE student_id = ?
       ORDER BY contest_date DESC LIMIT 20`,
      [student.id]
    );

    const [[snap]] = await db.query(
      `SELECT total_score FROM leaderboard_snapshots
       WHERE student_id = ? ORDER BY snapshot_date DESC LIMIT 1`,
      [student.id]
    );

    // Rank among all students
    const [[rankRow]] = await db.query(
      `SELECT COUNT(*) + 1 AS user_rank
       FROM leaderboard_snapshots
       WHERE snapshot_date = CURDATE()
         AND total_score > ?`,
      [snap?.total_score || 0]
    );

    res.json({
      success: true,
      data: {
        ...student,
        total_score:    snap?.total_score || 0,
        overall_rank:   rankRow?.user_rank || '-',
        platforms:      stats,
        contest_history: contestHistory,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/students  – add a new student ────────────────────────────────
router.post('/', async (req, res) => {
  const {
    roll_number, name, email, department, year,
    leetcode_un, codeforces_un, codechef_un, hackerrank_un, skillrack_id
  } = req.body;

  if (!roll_number || !name)
    return res.status(400).json({ success: false, message: 'roll_number and name required' });

  try {
    const [result] = await db.query(
      `INSERT INTO students
         (roll_number, name, email, department, year,
          leetcode_un, codeforces_un, codechef_un, hackerrank_un, skillrack_id)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [roll_number, name, email, department||'CSE', year||2,
       leetcode_un||null, codeforces_un||null, codechef_un||null,
       hackerrank_un||null, skillrack_id||null]
    );
    const [[student]] = await db.query('SELECT * FROM students WHERE id=?', [result.insertId]);

    // Kick off async data fetch for the new student
    syncStudent(student).catch(console.error);

    res.status(201).json({ success: true, data: student });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ success: false, message: 'Roll number already exists' });
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PUT /api/students/:rollNumber  – update usernames ─────────────────────
router.put('/:rollNumber', async (req, res) => {
  try {
    const fields = ['name','email','department','year',
      'leetcode_un','codeforces_un','codechef_un','hackerrank_un','skillrack_id'];
    const updates = [];
    const values  = [];
    fields.forEach(f => {
      if (req.body[f] !== undefined) { updates.push(`${f}=?`); values.push(req.body[f]); }
    });
    if (!updates.length)
      return res.status(400).json({ success: false, message: 'Nothing to update' });

    values.push(req.params.rollNumber);
    await db.query(`UPDATE students SET ${updates.join(',')} WHERE roll_number=?`, values);
    res.json({ success: true, message: 'Updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── DELETE /api/students/:rollNumber ──────────────────────────────────────
router.delete('/:rollNumber', async (req, res) => {
  try {
    await db.query('DELETE FROM students WHERE roll_number=?', [req.params.rollNumber]);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/students/:rollNumber/refresh  – trigger manual refresh ───────
router.post('/:rollNumber/refresh', async (req, res) => {
  try {
    const [[student]] = await db.query(
      'SELECT * FROM students WHERE roll_number=?',
      [req.params.rollNumber]
    );
    if (!student) return res.status(404).json({ success: false, message: 'Not found' });

    // Run sync in background
    syncStudent(student)
      .then(r => console.log('Manual refresh done:', r))
      .catch(console.error);

    res.json({ success: true, message: 'Refresh started (runs in background)' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /api/students/refresh-all ────────────────────────────────────────
router.post('/refresh-all', async (req, res) => {
  syncAll().catch(console.error);
  res.json({ success: true, message: 'Full refresh started' });
});

module.exports = router;
