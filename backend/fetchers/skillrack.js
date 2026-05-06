// fetchers/skillrack.js
// SkillRack is a closed platform — data is fetched via their internal search
// endpoint. This uses their public profile search by enrollment number.

const axios   = require('axios');
const cheerio = require('cheerio');

async function fetchSkillRack(rollNumber) {
  if (!rollNumber) return null;
  try {
    // SkillRack profile page (replace with actual endpoint for your college)
    // The URL pattern may differ per institution. Most use:
    // https://www.skillrack.com/profile/{id}/code
    const { data: html } = await axios.get(
      `https://www.skillrack.com/faces/candidate/candidatepublicprofile.xhtml?enroll=${rollNumber}`,
      {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        timeout: 15000,
      }
    );

    const $ = cheerio.load(html);

    // Points / score
    const pointsText  = $('[id*="totpoints"], .points-count').first().text().trim();
    const points      = parseInt(pointsText.replace(/\D/g, '')) || 0;

    // Programs solved
    const solvedText  = $('[id*="totprog"], .programs-solved').first().text().trim();
    const solved      = parseInt(solvedText.replace(/\D/g, '')) || 0;

    // Gold medals
    const goldText    = $('[id*="goldmedal"], .gold-count').first().text().trim();
    const gold        = parseInt(goldText.replace(/\D/g, '')) || 0;

    // Rank in institution
    const rankText    = $('[id*="instrank"], .inst-rank').first().text().trim();
    const rank        = parseInt(rankText.replace(/\D/g, '')) || 0;

    return {
      platform:        'skillrack',
      problems_solved: solved,
      contest_rating:  points,
      global_rank:     rank,
      badges:          gold,
      streak:          0,
      extra_data: JSON.stringify({ gold_medals: gold, total_points: points }),
    };
  } catch (err) {
    console.error(`[SkillRack] ${rollNumber}: ${err.message}`);
    // Return zeros if SkillRack is unreachable (common outside campus network)
    return {
      platform: 'skillrack',
      problems_solved: 0, contest_rating: 0,
      global_rank: 0, badges: 0, streak: 0,
      extra_data: '{}',
    };
  }
}

module.exports = { fetchSkillRack };
