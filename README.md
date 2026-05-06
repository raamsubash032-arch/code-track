# 🚀 CodeTrack — Student Coding Profile Tracker

A real-time, full-stack web app to track coding performance of college students
across **LeetCode, Codeforces, CodeChef, HackerRank, and SkillRack** — with
live leaderboards, student profiles, and auto-syncing data.

---

## 📁 Project Structure

```
student-coding-tracker/
├── backend/
│   ├── server.js              ← Express app entry point
│   ├── db.js                  ← MySQL connection pool
│   ├── .env                   ← Your config (don't commit!)
│   ├── package.json
│   ├── routes/
│   │   ├── students.js        ← CRUD + profile API
│   │   └── leaderboard.js     ← Ranking APIs
│   └── fetchers/
│       ├── leetcode.js        ← LeetCode GraphQL fetcher
│       ├── codeforces.js      ← Codeforces REST fetcher
│       ├── codechef.js        ← CodeChef scraper
│       ├── hackerrank.js      ← HackerRank API fetcher
│       ├── skillrack.js       ← SkillRack scraper
│       └── syncStudent.js     ← Core sync orchestrator
├── frontend/
│   ├── index.html             ← Single-page app
│   ├── style.css              ← Dark terminal aesthetic
│   └── app.js                 ← All frontend logic
├── database/
│   └── schema.sql             ← MySQL schema + sample data
├── python/
│   ├── fetch_all.py           ← Standalone Python fetcher
│   └── requirements.txt
└── README.md
```

---

## ⚙️ Prerequisites

| Tool | Version |
|------|---------|
| Node.js | v18+ |
| npm | v9+ |
| MySQL | v8+ |
| Python | v3.9+ (optional) |

---

## 🛠️ Setup — Step by Step

### Step 1: Install MySQL & Create Database

```bash
# Login to MySQL
mysql -u root -p

# Run the schema
source /path/to/student-coding-tracker/database/schema.sql;

# Verify
SHOW TABLES;
SELECT * FROM students;
EXIT;
```

### Step 2: Configure Environment

```bash
cd backend/
cp .env .env.local    # already created; just edit it
nano .env
```

Edit these values:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_actual_password
DB_NAME=student_coding_tracker
PORT=5000
```

### Step 3: Install Node.js Dependencies

```bash
cd backend/
npm install
```

### Step 4: Start the Server

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

The server runs at: **http://localhost:5000**

The frontend is served automatically from the `/frontend` folder.

---

## 🐍 Optional: Python Fetcher

If you want to run a one-time bulk fetch or use Python as a cron job:

```bash
cd python/
pip install -r requirements.txt

# Fetch all students
python fetch_all.py

# Fetch only one student
python fetch_all.py --roll 21CS001

# Fetch only LeetCode + Codeforces for all
python fetch_all.py --platform leetcode codeforces
```

---

## 📡 API Reference

### Students

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/students` | List all students with scores |
| GET    | `/api/students/search?q=name` | Search students |
| GET    | `/api/students/:rollNo` | Full profile with all platform data |
| POST   | `/api/students` | Add new student |
| PUT    | `/api/students/:rollNo` | Update student info |
| DELETE | `/api/students/:rollNo` | Remove student |
| POST   | `/api/students/:rollNo/refresh` | Trigger data refresh for one student |
| POST   | `/api/students/refresh-all` | Trigger full sync for all students |

### Leaderboard

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/leaderboard` | Overall ranking |
| GET    | `/api/leaderboard/leetcode` | LeetCode ranking |
| GET    | `/api/leaderboard/codeforces` | Codeforces ranking |
| GET    | `/api/leaderboard/codechef` | CodeChef ranking |
| GET    | `/api/leaderboard/hackerrank` | HackerRank ranking |
| GET    | `/api/leaderboard/skillrack` | SkillRack ranking |
| GET    | `/api/leaderboard/stats/summary` | Dashboard summary stats |
| GET    | `/api/leaderboard/trend/history?days=7` | Score history |

### Example: Add a Student via cURL

```bash
curl -X POST http://localhost:5000/api/students \
  -H "Content-Type: application/json" \
  -d '{
    "roll_number": "21CS010",
    "name": "Karthik Rajan",
    "email": "karthik@college.edu",
    "department": "CSE",
    "year": 3,
    "leetcode_un": "karthik_lc",
    "codeforces_un": "karthik_cf",
    "codechef_un": "karthik_cc",
    "hackerrank_un": "karthik_hr",
    "skillrack_id": "21CS010"
  }'
```

---

## 🏆 Score Formula

The **Total Score** that drives the leaderboard is computed as:

```
Score = 
  (LC_solved × 10) + (LC_rating × 1)  +
  (CF_solved × 8)  + (CF_rating × 0.5) +
  (CC_solved × 8)  + (CC_rating × 0.5) +
  (HR_solved × 5)  + (HR_rating × 0.1) +
  (SR_solved × 3)  + (SR_rating × 0.01)
```

You can adjust these weights in `backend/fetchers/syncStudent.js`.

---

## ⏰ Auto-Sync Schedule

By default, student data is refreshed every **6 hours** via a cron job
built into the backend. Change this in `.env`:

```env
# Every 6 hours (default)
CRON_SCHEDULE=0 */6 * * *

# Every 2 hours
CRON_SCHEDULE=0 */2 * * *

# Every night at midnight
CRON_SCHEDULE=0 0 * * *
```

---

## 🌐 Frontend Features

- **Dashboard** — live stats overview, platform summaries, top 5
- **Students Grid** — all 60 students, filterable by name/dept/year
- **Profile Modal** — click any student for deep detail view
- **Leaderboard** — overall + per-platform tabs with rankings
- **Global Search** — instant search by name or roll number
- **Add Student** — form to register new students
- **Manual Refresh** — force re-fetch any student or all students
- **Live Clock** — shows connection is live

---

## 🔧 SkillRack Notes

SkillRack is a private institutional platform. The scraper works when:
- The server runs **inside your college network** (or VPN)
- Public profiles are enabled for students

If SkillRack is inaccessible, scores will default to 0 for that platform.

---

## 📦 Adding More Students (Bulk)

Edit `database/schema.sql` to add students, or use the API endpoint:

```bash
# Loop through a CSV file (example bash script)
while IFS=, read -r roll name dept lc cf cc hr sr; do
  curl -X POST http://localhost:5000/api/students \
    -H "Content-Type: application/json" \
    -d "{\"roll_number\":\"$roll\",\"name\":\"$name\",\"department\":\"$dept\",\"leetcode_un\":\"$lc\",\"codeforces_un\":\"$cf\",\"codechef_un\":\"$cc\",\"hackerrank_un\":\"$hr\",\"skillrack_id\":\"$sr\"}"
done < students.csv
```

---

## 🚀 Production Deployment Tips

1. Use **PM2** to keep Node.js running:
   ```bash
   npm install -g pm2
   pm2 start backend/server.js --name codetrack
   pm2 save && pm2 startup
   ```

2. Use **Nginx** as a reverse proxy pointing to port 5000

3. Set up **MySQL user** with limited permissions (don't use root in prod)

---

Made with ❤️ for your college's coding community.
