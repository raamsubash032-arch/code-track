// fetchers/leetcode.js
const axios = require('axios');

const GQL = 'https://leetcode.com/graphql';

const STATS_QUERY = `
  query userPublicProfile($username: String!) {
    matchedUser(username: $username) {
      username
      profile { ranking }
      submitStatsGlobal {
        acSubmissionNum {
          difficulty count
        }
      }
      badges { name }
      userCalendar { streak totalActiveDays }
    }
    userContestRanking(username: $username) {
      rating
      globalRanking
      totalParticipants
      attendedContestsCount
    }
  }
`;

async function fetchLeetCode(username) {
  if (!username) return null;
  try {
    const { data } = await axios.post(GQL,
      { query: STATS_QUERY, variables: { username } },
      {
        headers: {
          'Content-Type': 'application/json',
          'Referer': 'https://leetcode.com',
        },
        timeout: 10000,
      }
    );

    const u = data?.data?.matchedUser;
    const cr = data?.data?.userContestRanking;
    if (!u) return null;

    const acMap = {};
    (u.submitStatsGlobal?.acSubmissionNum || []).forEach(d => {
      acMap[d.difficulty] = d.count;
    });

    return {
      platform:        'leetcode',
      problems_solved: acMap['All'] || 0,
      contest_rating:  cr ? Math.round(cr.rating) : 0,
      global_rank:     cr?.globalRanking || 0,
      badges:          u.badges?.length || 0,
      streak:          u.userCalendar?.streak || 0,
      extra_data: JSON.stringify({
        easy:    acMap['Easy']   || 0,
        medium:  acMap['Medium'] || 0,
        hard:    acMap['Hard']   || 0,
        contests: cr?.attendedContestsCount || 0,
        profile_rank: u.profile?.ranking || 0,
      }),
    };
  } catch (err) {
    console.error(`[LeetCode] ${username}: ${err.message}`);
    return null;
  }
}

module.exports = { fetchLeetCode };
