// fetchers/syncStudent.js
const db = require('../db');
const { fetchLeetCode }   = require('./leetcode');
const { fetchCodeforces } = require('./codeforces');
const { fetchCodeChef }   = require('./codechef');
const { fetchHackerRank } = require('./hackerrank');
const { fetchSkillRack }  = require('./skillrack');

// Score formula: weighted sum across platforms
function computeTotalScore(statsRows) {
  const weights = {
    leetcode:   { solved: 10, rating: 1 },
    codeforces: { solved: 8,  rating: 0.5 },
    codechef:   { solved: 8,  rating: 0.5 },
    hackerrank: { solved: 5,  rating: 0.1 },
    skillrack:  { solved: 3,  rating: 0.01 },
  };
  return statsRows.reduce((total, row) => {
    const w = weights[row.platform] || { solved: 5, rating: 0.5 };
    return total + row.problems_solved * w.solved + row.contest_rating * w.rating;
  }, 0);
}

async function syncStudent(student) {
  console.log(`🔄  Syncing: ${student.name} (${student.roll_number})`);

  const fetchers = [
    { fn: fetchLeetCode,   arg: student.leetcode_un,   platform: 'leetcode' },
    { fn: fetchCodeforces, arg: student.codeforces_un, platform: 'codeforces' },
    { fn: fetchCodeChef,   arg: student.codechef_un,   platform: 'codechef' },
    { fn: fetchHackerRank, arg: student.hackerrank_un, platform: 'hackerrank' },
    { fn: fetchSkillRack,  arg: student.skillrack_id,  platform: 'skillrack' },
  ];

  const results = await Promise.allSettled(
    fetchers.map(({ fn, arg }) => fn(arg))
  );

  const statsRows = [];
  for (let i = 0; i < fetchers.length; i++) {
    const outcome = results[i];
    if (outcome.status === 'fulfilled' && outcome.value) {
      const s = outcome.value;
      statsRows.push(s);

      await db.query(
        `INSERT INTO coding_stats
           (student_id, platform, problems_solved, contest_rating,
            global_rank, badges, streak, extra_data, last_fetched)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
           problems_solved = VALUES(problems_solved),
           contest_rating  = VALUES(contest_rating),
           global_rank     = VALUES(global_rank),
           badges          = VALUES(badges),
           streak          = VALUES(streak),
           extra_data      = VALUES(extra_data),
           last_fetched    = NOW()`,
        [student.id, s.platform, s.problems_solved, s.contest_rating,
         s.global_rank, s.badges, s.streak, s.extra_data]
      );
    }
  }

  // Update leaderboard snapshot for today
  const score = Math.round(computeTotalScore(statsRows));
  const today = new Date().toISOString().slice(0, 10);
  await db.query(
    `INSERT INTO leaderboard_snapshots (student_id, total_score, snapshot_date)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE total_score = VALUES(total_score)`,
    [student.id, score, today]
  );

  console.log(`✅  Done: ${student.name} → score=${score}`);
  return { student: student.name, score, platforms: statsRows.length };
}

async function syncAll() {
  const [students] = await db.query('SELECT * FROM students');
  console.log(`\n🚀  Starting full sync for ${students.length} students...\n`);
  const summary = [];
  for (const s of students) {
    try {
      const result = await syncStudent(s);
      summary.push(result);
      // Small delay to avoid rate limiting
      await new Promise(r => setTimeout(r, 1500));
    } catch (err) {
      console.error(`❌  Failed ${s.name}: ${err.message}`);
    }
  }
  console.log('\n🎉  Full sync complete!\n');
  return summary;
}

module.exports = { syncStudent, syncAll, computeTotalScore };
