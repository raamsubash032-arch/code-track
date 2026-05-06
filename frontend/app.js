/* ═══════════════════════════════════════════════════════════
   CodeTrack — Frontend Application
   ═══════════════════════════════════════════════════════════ */
 
const API = window.location.origin + '/api';
 
// ── State ────────────────────────────────────────────────────────────────────
let allStudents = [];
let currentSort  = 'score';
let currentLbTab = 'overall';
 
// ══════════════════════════════════════════════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════════════════════════════════════════════
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`view-${view}`).classList.add('active');
 
    if (view === 'dashboard')    loadDashboard();
    if (view === 'students')     renderStudents();
    if (view === 'leaderboard')  loadLeaderboard('overall');
  });
});
 
// Platform leaderboard buttons on dashboard
document.querySelectorAll('.plat-lb-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const plat = btn.dataset.platform;
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelector('[data-view="leaderboard"]').classList.add('active');
    document.getElementById('view-leaderboard').classList.add('active');
    loadLeaderboard(plat);
  });
});
 
// ══════════════════════════════════════════════════════════════════════════════
// SEARCH
// ══════════════════════════════════════════════════════════════════════════════
const searchInput   = document.getElementById('global-search');
const searchResults = document.getElementById('search-results');
let searchTimeout;
 
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  const q = searchInput.value.trim();
  if (!q) { searchResults.classList.add('hidden'); return; }
  searchTimeout = setTimeout(() => performSearch(q), 280);
});
 
searchInput.addEventListener('keydown', e => {
  if (e.key === 'Escape') { searchResults.classList.add('hidden'); searchInput.value = ''; }
});
 
async function performSearch(q) {
  // Search locally in cached students first
  const results = allStudents.filter(s =>
    s.name.toLowerCase().includes(q.toLowerCase()) ||
    s.roll_number.toLowerCase().includes(q.toLowerCase())
  );
 
  if (!results.length) {
    searchResults.innerHTML = '<div class="no-data">No students found</div>';
  } else {
    searchResults.innerHTML = results.slice(0, 8).map(s => `
      <div class="search-result-item" data-roll="${s.roll_number}">
        <span class="sr-roll">${s.roll_number}</span>
        <span class="sr-name">${s.name}</span>
        <span class="sr-dept">${s.department} · Year ${s.year}</span>
      </div>
    `).join('');
 
    searchResults.querySelectorAll('.search-result-item').forEach(item => {
      item.addEventListener('click', () => {
        openStudentProfile(item.dataset.roll);
        searchResults.classList.add('hidden');
        searchInput.value = '';
      });
    });
  }
  searchResults.classList.remove('hidden');
}
 
document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-bar-wrapper')) {
    searchResults.classList.add('hidden');
  }
});
 
// ══════════════════════════════════════════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════
async function loadDashboard() {
  try {
    const [studRes, sumRes] = await Promise.all([
      fetch(`${API}/students`),
      fetch(`${API}/leaderboard/stats/summary`),
    ]);
 
    const studData = await studRes.json();
    const sumData  = await sumRes.json();
 
    if (studData.success) {
      allStudents = studData.data;
      document.getElementById('stat-students').textContent = allStudents.length;
    }
 
    if (sumData.success) {
      const t = sumData.data.totals;
      document.getElementById('stat-problems').textContent = fmt(t.total_problems);
      document.getElementById('stat-highest').textContent  = fmt(t.highest_rating);
      document.getElementById('stat-avg').textContent      = Math.round(t.avg_rating);
 
      // Platform stats
      const ps = {};
      sumData.data.platformStats.forEach(p => { ps[p.platform] = p; });
 
      setPlat('lc',  ps.leetcode);
      setPlat('cf',  ps.codeforces);
      setPlat('cc',  ps.codechef);
      setPlat('hr',  ps.hackerrank);
      setPlat('sr',  ps.skillrack);
    }
 
    // Top 5
    renderTop5(allStudents.slice(0, 5));
 
  } catch (err) {
    console.error('Dashboard load error:', err);
    showToast('Failed to load dashboard data', 'error');
  }
}
 
function setPlat(prefix, data) {
  if (!data) return;
  const s = document.getElementById(`${prefix}-solved`);
  const r = document.getElementById(`${prefix}-rating`);
  if (s) s.textContent = fmt(data.total_solved);
  if (r) r.textContent = fmt(data.max_rating);
}
 
function renderTop5(students) {
  const container = document.getElementById('top5-list');
  if (!students.length) {
    container.innerHTML = '<div class="no-data">No data yet — add students first</div>';
    return;
  }
  container.innerHTML = students.map((s, i) => `
    <div class="top5-item" data-roll="${s.roll_number}">
      <div class="top5-rank rank-${i+1}">${['🥇','🥈','🥉','4','5'][i]}</div>
      <div class="top5-info">
        <div class="top5-name">${s.name}</div>
        <div class="top5-roll">${s.roll_number} · ${s.department}</div>
      </div>
      <div class="top5-score">${fmt(s.total_score || 0)}</div>
    </div>
  `).join('');
 
  container.querySelectorAll('.top5-item').forEach(item => {
    item.addEventListener('click', () => openStudentProfile(item.dataset.roll));
  });
}
 
// ══════════════════════════════════════════════════════════════════════════════
// STUDENTS GRID
// ══════════════════════════════════════════════════════════════════════════════
function renderStudents() {
  const q    = document.getElementById('students-filter').value.toLowerCase();
  const dept = document.getElementById('dept-filter').value;
  const year = document.getElementById('year-filter').value;
 
  let filtered = allStudents.filter(s => {
    const matchQ = !q || s.name.toLowerCase().includes(q) || s.roll_number.toLowerCase().includes(q);
    const matchD = !dept || s.department === dept;
    const matchY = !year || String(s.year) === year;
    return matchQ && matchD && matchY;
  });
 
  if (currentSort === 'score') {
    filtered.sort((a, b) => (b.total_score || 0) - (a.total_score || 0));
  } else {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  }
 
  const grid = document.getElementById('students-grid');
 
  if (!filtered.length) {
    grid.innerHTML = '<div class="no-data">No students match your filters</div>';
    return;
  }
 
  grid.innerHTML = filtered.map((s, i) => {
    const platforms = ['leetcode_un','codeforces_un','codechef_un','hackerrank_un','skillrack_id'];
    const platLabels = { leetcode_un:'LC', codeforces_un:'CF', codechef_un:'CC', hackerrank_un:'HR', skillrack_id:'SR' };
    const platChips = platforms.map(p => `
      <span class="sc-plat-chip ${s[p] ? 'has-data' : ''}">${platLabels[p]}</span>
    `).join('');
 
    return `
      <div class="student-card" data-roll="${s.roll_number}">
        <div class="sc-header">
          <div>
            <div class="sc-name">${s.name}</div>
            <div class="sc-roll">${s.roll_number}</div>
          </div>
          <div>
            <div class="sc-score">${fmt(s.total_score || 0)}</div>
            <div class="sc-score-label">Score</div>
          </div>
        </div>
        <div style="font-size:0.8rem;color:var(--text-dim)">${s.department} · Year ${s.year}</div>
        <div class="sc-platforms">${platChips}</div>
      </div>
    `;
  }).join('');
 
  grid.querySelectorAll('.student-card').forEach(card => {
    card.addEventListener('click', () => openStudentProfile(card.dataset.roll));
  });
}
 
// Filters
document.getElementById('students-filter').addEventListener('input', renderStudents);
document.getElementById('dept-filter').addEventListener('change', renderStudents);
document.getElementById('year-filter').addEventListener('change', renderStudents);
document.querySelectorAll('.sort-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentSort = btn.dataset.sort;
    renderStudents();
  });
});
 
// ══════════════════════════════════════════════════════════════════════════════
// LEADERBOARD
// ══════════════════════════════════════════════════════════════════════════════
document.querySelectorAll('.lb-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.lb-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    loadLeaderboard(tab.dataset.lb);
  });
});
 
async function loadLeaderboard(platform = 'overall') {
  currentLbTab = platform;
  // Update active tab
  document.querySelectorAll('.lb-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.lb === platform);
  });
 
  const tbody = document.getElementById('lb-tbody');
  tbody.innerHTML = '<tr><td colspan="6" class="loading-spinner">Loading rankings…</td></tr>';
 
  try {
    const endpoint = platform === 'overall'
      ? `${API}/leaderboard`
      : `${API}/leaderboard/${platform}`;
 
    const res = await fetch(endpoint);
    const { success, data } = await res.json();
    if (!success) throw new Error('API error');
 
    // Update column headers
    const h1 = document.getElementById('lb-col1');
    const h2 = document.getElementById('lb-col2');
    if (platform === 'overall') {
      h1.textContent = 'Total Score'; h2.textContent = '–';
    } else {
      h1.textContent = 'Rating'; h2.textContent = 'Solved';
    }
 
    if (!data.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="no-data">No data available</td></tr>';
      return;
    }
 
    tbody.innerHTML = data.map((row, i) => {
      const rank = row.rank || i + 1;
      const rankClass = rank <= 3 ? `r${rank}` : '';
      const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;
      const col1 = platform === 'overall' ? fmt(row.total_score) : fmt(row.contest_rating);
      const col2 = platform === 'overall' ? '–'                  : fmt(row.problems_solved);
 
      return `
        <tr data-roll="${row.roll_number}">
          <td class="td-rank ${rankClass}">${rankEmoji}</td>
          <td class="td-name">${row.name}</td>
          <td class="td-roll">${row.roll_number}</td>
          <td>${row.department || '–'}</td>
          <td class="td-score">${col1}</td>
          <td class="td-rating">${col2}</td>
        </tr>
      `;
    }).join('');
 
    tbody.querySelectorAll('tr[data-roll]').forEach(tr => {
      tr.addEventListener('click', () => openStudentProfile(tr.dataset.roll));
    });
 
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="6" class="no-data">Failed to load leaderboard</td></tr>';
    console.error(err);
  }
}
 
// ══════════════════════════════════════════════════════════════════════════════
// STUDENT PROFILE MODAL
// ══════════════════════════════════════════════════════════════════════════════
async function openStudentProfile(rollNumber) {
  const modal   = document.getElementById('profile-modal');
  const content = document.getElementById('modal-content');
  content.innerHTML = '<div class="loading-spinner">Loading profile…</div>';
  modal.classList.add('open');
 
  try {
    const res = await fetch(`${API}/students/${rollNumber}`);
 
    // Check if HTTP response is ok
    if (!res.ok) {
      throw new Error(`Server returned ${res.status}: ${res.statusText}`);
    }
 
    const json = await res.json();
    console.log('Student API response:', json); // DEBUG — check browser console
 
    if (!json.success) throw new Error(json.message || 'API returned failure');
 
    const data = json.data;
    console.log('Platforms received:', data.platforms); // DEBUG
 
    const initials = data.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
 
    // Badge class map — fixed (was using wrong slice before)
    const badgeClass = {
      leetcode: 'lc', codeforces: 'cf', codechef: 'cc',
      hackerrank: 'hr', skillrack: 'sr'
    };
 
    const platforms = Array.isArray(data.platforms) ? data.platforms : [];
 
    const platformCards = platforms.map(p => {
      try {
        const extra = safeJSON(p.extra_data) || {};
        const rows  = buildPlatformRows(p.platform, p, extra);
        const bc    = badgeClass[p.platform] || 'lc';
        return `
          <div class="mp-plat-card">
            <div class="mp-plat-title">
              <span class="plat-badge ${bc}">${bc.toUpperCase()}</span>
              ${capitalize(p.platform)}
            </div>
            ${rows}
            <div style="font-size:0.7rem;color:var(--text-muted);margin-top:6px">
              Updated: ${timeAgo(p.last_fetched)}
            </div>
          </div>`;
      } catch (cardErr) {
        console.error('Error rendering platform card:', p.platform, cardErr);
        return `<div class="mp-plat-card"><div class="mp-plat-title">${p.platform}</div><p style="color:var(--text-dim);font-size:.8rem">Error rendering data</p></div>`;
      }
    }).join('');
 
    const unChips = [
      data.leetcode_un   && `<span class="mp-un-chip">LC: ${data.leetcode_un}</span>`,
      data.codeforces_un && `<span class="mp-un-chip">CF: ${data.codeforces_un}</span>`,
      data.codechef_un   && `<span class="mp-un-chip">CC: ${data.codechef_un}</span>`,
      data.hackerrank_un && `<span class="mp-un-chip">HR: ${data.hackerrank_un}</span>`,
      data.skillrack_id  && `<span class="mp-un-chip">SR: ${data.skillrack_id}</span>`,
    ].filter(Boolean).join('');
 
    const noDataMsg = `
      <div class="no-data" style="padding:20px;text-align:center">
        ⚠️ No platform data yet.<br/>
        <small style="color:var(--text-dim)">
          Run: <code>python fetch_all.py --roll ${data.roll_number}</code>
        </small>
      </div>`;
 
    content.innerHTML = `
      <div class="mp-header">
        <div class="mp-avatar">${initials}</div>
        <div>
          <div class="mp-name">${data.name}</div>
          <div class="mp-roll">${data.roll_number}</div>
          <div class="mp-meta">${data.department || '–'} · Year ${data.year || '–'} · ${data.email || 'No email'}</div>
        </div>
        <div class="mp-score-box">
          <div class="mp-score">${fmt(data.total_score || 0)}</div>
          <div class="mp-rank">Rank #${data.overall_rank || '–'}</div>
        </div>
      </div>
 
      <div class="mp-usernames">
        <div class="mp-un-title">Platform Usernames</div>
        <div class="mp-un-chips">${unChips || '<span style="color:var(--text-muted)">None added</span>'}</div>
      </div>
 
      <div class="mp-platforms">
        ${platformCards || noDataMsg}
      </div>
 
      <button class="mp-refresh-btn" id="mp-refresh-btn" data-roll="${data.roll_number}">
        ⟳ Refresh Data Now
      </button>
    `;
 
    document.getElementById('mp-refresh-btn').addEventListener('click', async () => {
      showToast('Refreshing data in background…', 'info');
      try {
        await fetch(`${API}/students/${rollNumber}/refresh`, { method: 'POST' });
        showToast('Refresh started! Reload in 30 seconds.', 'success');
      } catch (e) {
        showToast('Refresh failed: ' + e.message, 'error');
      }
    });
 
  } catch (err) {
    console.error('openStudentProfile error:', err);
    content.innerHTML = `
      <div class="no-data" style="padding:30px;text-align:center">
        <div style="font-size:1.5rem;margin-bottom:12px">❌</div>
        <div style="color:var(--red);font-weight:600">${err.message}</div>
        <div style="color:var(--text-dim);font-size:.82rem;margin-top:8px">
          Check browser Console (F12) for details
        </div>
      </div>`;
  }
}
 
function buildPlatformRows(platform, p, extra) {
  const rows = [
    ['Problems Solved', fmt(p.problems_solved)],
    ['Contest Rating',  fmt(p.contest_rating)],
    ['Badges',          p.badges],
  ];
 
  if (platform === 'leetcode' && extra) {
    rows.push(['Easy', extra.easy], ['Medium', extra.medium], ['Hard', extra.hard]);
    rows.push(['Contests', extra.contests]);
  }
  if (platform === 'codeforces' && extra) {
    rows.push(['Rank', extra.rank], ['Max Rating', fmt(extra.max_rating)]);
    rows.push(['Contests', extra.contests_attended]);
  }
  if (platform === 'codechef' && extra) {
    rows.push(['Stars', '★'.repeat(extra.stars || 0) || '–']);
  }
 
  return rows.map(([k, v]) => `
    <div class="mp-plat-row">
      <span>${k}</span>
      <span>${v ?? '–'}</span>
    </div>
  `).join('');
}
 
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('profile-modal').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});
function closeModal() {
  document.getElementById('profile-modal').classList.remove('open');
}
 
// ══════════════════════════════════════════════════════════════════════════════
// ADD STUDENT FORM
// ══════════════════════════════════════════════════════════════════════════════
document.getElementById('add-student-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form    = e.target;
  const btn     = form.querySelector('.submit-btn');
  const msgEl   = document.getElementById('form-msg');
  const formData = new FormData(form);
  const body     = Object.fromEntries(formData.entries());
 
  btn.disabled = true;
  btn.textContent = 'Adding…';
  msgEl.className = 'form-msg hidden';
 
  try {
    const res  = await fetch(`${API}/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.message);
 
    msgEl.textContent  = `✅ ${data.data.name} added! Data fetch started in background.`;
    msgEl.className    = 'form-msg success';
    form.reset();
 
    // Refresh student list
    await loadAllStudents();
    showToast(`${data.data.name} added successfully!`, 'success');
 
  } catch (err) {
    msgEl.textContent = `❌ ${err.message}`;
    msgEl.className   = 'form-msg error';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Add Student & Fetch Data ⟶';
  }
});
 
// ══════════════════════════════════════════════════════════════════════════════
// GLOBAL REFRESH
// ══════════════════════════════════════════════════════════════════════════════
document.getElementById('global-refresh').addEventListener('click', async () => {
  const btn = document.getElementById('global-refresh');
  btn.classList.add('spinning');
  showToast('Full data refresh triggered!', 'info');
  try {
    await fetch(`${API}/students/refresh-all`, { method: 'POST' });
    await loadAllStudents();
    showToast('Refresh complete!', 'success');
  } catch (err) {
    showToast('Refresh failed', 'error');
  } finally {
    btn.classList.remove('spinning');
  }
});
 
// ══════════════════════════════════════════════════════════════════════════════
// UTILITIES
// ══════════════════════════════════════════════════════════════════════════════
async function loadAllStudents() {
  try {
    const res = await fetch(`${API}/students`);
    const { success, data } = await res.json();
    if (success) allStudents = data;
  } catch (_) {}
}
 
function fmt(n) {
  if (n == null || n === '') return '–';
  const num = Number(n);
  if (isNaN(num)) return n;
  return num >= 1000 ? (num / 1000).toFixed(1) + 'k' : String(num);
}
 
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
 
function safeJSON(str) {
  try { return JSON.parse(str); } catch(_) { return null; }
}
 
function timeAgo(dateStr) {
  if (!dateStr) return 'Never';
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
 
let toastTimer;
function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className   = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.classList.add('hidden'); }, 3500);
}
 
// ══════════════════════════════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════════════════════════════
(async function init() {
  await loadAllStudents();
  loadDashboard();
 
  // Last sync time
  setInterval(() => {
    document.getElementById('last-sync').textContent = 'Live · ' + new Date().toLocaleTimeString();
  }, 1000);
})();