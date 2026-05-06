// fetchers/hackerrank.js
const axios = require('axios');

async function fetchHackerRank(username) {
  if (!username) return null;
  try {
    // HackerRank public badges/scores API
    const [scoreRes, badgeRes] = await Promise.all([
      axios.get(`https://www.hackerrank.com/rest/hackers/${username}/scores_elo`,
        { timeout: 10000, headers: { 'User-Agent': 'Mozilla/5.0' } }),
      axios.get(`https://www.hackerrank.com/rest/hackers/${username}/badges`,
        { timeout: 10000, headers: { 'User-Agent': 'Mozilla/5.0' } }),
    ]);

    const scores = scoreRes.data?.models || [];
    const badges = badgeRes.data?.models || [];

    // Sum total problems via solved count (badges often have this)
    const badgeCount   = badges.length;
    const totalSolved  = badges.reduce((acc, b) => acc + (b.solved || 0), 0);
    const goldBadges   = badges.filter(b => b.stars === 3).length;

    // Highest score track for "rating"
    const topScore = scores.length
      ? Math.max(...scores.map(s => s.score || 0))
      : 0;

    return {
      platform:        'hackerrank',
      problems_solved: totalSolved,
      contest_rating:  topScore,
      global_rank:     0,
      badges:          badgeCount,
      streak:          goldBadges,  // repurpose streak as gold badges
      extra_data: JSON.stringify({
        badge_details: badges.map(b => ({
          name: b.badge_name, stars: b.stars, solved: b.solved
        })),
      }),
    };
  } catch (err) {
    console.error(`[HackerRank] ${username}: ${err.message}`);
    return null;
  }
}

module.exports = { fetchHackerRank };
