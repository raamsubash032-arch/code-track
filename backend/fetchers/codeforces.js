// fetchers/codeforces.js
const axios = require('axios');

const CF_API = 'https://codeforces.com/api';

async function fetchCodeforces(username) {
  if (!username) return null;
  try {
    // User info
    const [infoRes, ratingRes] = await Promise.all([
      axios.get(`${CF_API}/user.info?handles=${username}`, { timeout: 10000 }),
      axios.get(`${CF_API}/user.rating?handle=${username}`, { timeout: 10000 }),
    ]);

    const user    = infoRes.data?.result?.[0];
    const history = ratingRes.data?.result || [];

    if (!user) return null;

    const latestRating = user.rating || 0;
    const maxRating    = user.maxRating || 0;

    // Determine title from rating
    const rank = user.rank || 'newbie';

    return {
      platform:        'codeforces',
      problems_solved: 0,            // CF doesn't expose this easily; see note
      contest_rating:  latestRating,
      global_rank:     0,
      badges:          0,
      streak:          history.length,   // # contests attended
      extra_data: JSON.stringify({
        max_rating:       maxRating,
        rank:             rank,
        max_rank:         user.maxRank,
        contests_attended: history.length,
        contribution:     user.contribution || 0,
        friend_of_count:  user.friendOfCount || 0,
        avatar:           user.titlePhoto,
      }),
    };
  } catch (err) {
    console.error(`[Codeforces] ${username}: ${err.message}`);
    return null;
  }
}

module.exports = { fetchCodeforces };
