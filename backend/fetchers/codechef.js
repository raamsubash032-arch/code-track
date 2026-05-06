// fetchers/codechef.js
const axios   = require('axios');
const cheerio = require('cheerio');

async function fetchCodeChef(username) {
  if (!username) return null;
  try {
    const { data: html } = await axios.get(
      `https://www.codechef.com/users/${username}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html',
        },
        timeout: 15000,
      }
    );

    const $ = cheerio.load(html);

    // Rating
    const ratingEl  = $('.rating-number').first().text().trim();
    const rating    = parseInt(ratingEl) || 0;

    // Stars
    const starEl    = $('.rating-star').first().text().trim();
    const stars     = (starEl.match(/★/g) || []).length;

    // Global rank
    const rankEl    = $('.ranking').first().text().trim();
    const globalRank = parseInt(rankEl.replace(/\D/g,'')) || 0;

    // Problems solved – count from the "Problems Solved" section
    let solved = 0;
    $('section.rating-data-section').each((_, el) => {
      const title = $(el).find('h5').text();
      if (title.toLowerCase().includes('problem')) {
        solved += $(el).find('a').length;
      }
    });

    // Fully solved (practice)
    const fullyText = $('.problems-solved h3').text();
    const fullyMatch = fullyText.match(/(\d+)/);
    if (fullyMatch) solved = parseInt(fullyMatch[1]);

    return {
      platform:        'codechef',
      problems_solved: solved,
      contest_rating:  rating,
      global_rank:     globalRank,
      badges:          stars,
      streak:          0,
      extra_data: JSON.stringify({ stars }),
    };
  } catch (err) {
    console.error(`[CodeChef] ${username}: ${err.message}`);
    return null;
  }
}

module.exports = { fetchCodeChef };
