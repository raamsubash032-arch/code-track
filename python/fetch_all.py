#!/usr/bin/env python3
"""
fetch_all.py  —  Python data fetcher for Student Coding Tracker
Run this standalone OR alongside the Node.js backend.
Useful for initial bulk loading or as a cron job alternative.

Usage:
    python fetch_all.py                  # fetch all students
    python fetch_all.py --roll 21CS001   # fetch single student
    python fetch_all.py --platform lc    # fetch only LeetCode for all
"""

import os, sys, json, time, argparse, re
import requests
import mysql.connector
from datetime import date
from bs4 import BeautifulSoup

# ── Config ────────────────────────────────────────────────────────────────────
DB_CONFIG = {
    'host':     os.getenv('DB_HOST', 'localhost'),
    'user':     os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', 'pass123'),
    'database': os.getenv('DB_NAME', 'student_coding_tracker'),
    'port':     int(os.getenv('DB_PORT', 3306)),
}

HEADERS = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

# ── Database ──────────────────────────────────────────────────────────────────
def get_db():
    return mysql.connector.connect(**DB_CONFIG)

def upsert_stats(cursor, student_id, platform, solved, rating,
                 global_rank=0, badges=0, streak=0, extra=None):
    cursor.execute("""
        INSERT INTO coding_stats
          (student_id, platform, problems_solved, contest_rating,
           global_rank, badges, streak, extra_data, last_fetched)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,NOW())
        ON DUPLICATE KEY UPDATE
          problems_solved = VALUES(problems_solved),
          contest_rating  = VALUES(contest_rating),
          global_rank     = VALUES(global_rank),
          badges          = VALUES(badges),
          streak          = VALUES(streak),
          extra_data      = VALUES(extra_data),
          last_fetched    = NOW()
    """, (student_id, platform, solved, rating,
          global_rank, badges, streak, json.dumps(extra or {})))

# ── LeetCode ──────────────────────────────────────────────────────────────────
def fetch_leetcode(username):
    if not username: return None
    query = """
    query($u:String!){
      matchedUser(username:$u){
        profile{ranking}
        submitStatsGlobal{acSubmissionNum{difficulty count}}
        badges{name}
        userCalendar{streak}
      }
      userContestRanking(username:$u){rating globalRanking attendedContestsCount}
    }"""
    try:
        r = requests.post('https://leetcode.com/graphql',
            json={'query': query, 'variables': {'u': username}},
            headers={**HEADERS, 'Referer':'https://leetcode.com'},
            timeout=12)
        d = r.json().get('data', {})
        u  = d.get('matchedUser', {})
        cr = d.get('userContestRanking') or {}
        if not u: return None

        ac = {x['difficulty']: x['count']
              for x in u.get('submitStatsGlobal', {}).get('acSubmissionNum', [])}
        return {
            'solved': ac.get('All', 0),
            'rating': round(cr.get('rating', 0)),
            'rank':   cr.get('globalRanking', 0),
            'badges': len(u.get('badges', [])),
            'streak': u.get('userCalendar', {}).get('streak', 0),
            'extra': {
                'easy': ac.get('Easy', 0), 'medium': ac.get('Medium', 0),
                'hard': ac.get('Hard', 0), 'contests': cr.get('attendedContestsCount', 0),
            }
        }
    except Exception as e:
        print(f'  [LeetCode] {username}: {e}')
        return None

# ── Codeforces ────────────────────────────────────────────────────────────────
def fetch_codeforces(username):
    if not username: return None
    try:
        r1 = requests.get(f'https://codeforces.com/api/user.info?handles={username}', timeout=10)
        r2 = requests.get(f'https://codeforces.com/api/user.rating?handle={username}', timeout=10)
        user    = r1.json().get('result', [{}])[0]
        history = r2.json().get('result', [])
        return {
            'solved': 0,
            'rating': user.get('rating', 0),
            'rank':   0,
            'badges': 0,
            'streak': len(history),
            'extra': {
                'max_rating': user.get('maxRating', 0),
                'rank': user.get('rank', 'newbie'),
                'contests': len(history),
            }
        }
    except Exception as e:
        print(f'  [Codeforces] {username}: {e}')
        return None

# ── CodeChef ──────────────────────────────────────────────────────────────────
def fetch_codechef(username):
    if not username: return None
    try:
        r = requests.get(f'https://www.codechef.com/users/{username}',
                         headers=HEADERS, timeout=15)
        soup = BeautifulSoup(r.text, 'html.parser')
        rating_el = soup.select_one('.rating-number')
        rating = int(rating_el.text.strip()) if rating_el else 0
        stars = soup.select_one('.rating-star')
        star_count = stars.text.count('★') if stars else 0
        solved = 0
        for sec in soup.select('section.rating-data-section'):
            h5 = sec.find('h5')
            if h5 and 'problem' in h5.text.lower():
                solved += len(sec.select('a'))
        return {
            'solved': solved, 'rating': rating, 'rank': 0,
            'badges': star_count, 'streak': 0,
            'extra': {'stars': star_count}
        }
    except Exception as e:
        print(f'  [CodeChef] {username}: {e}')
        return None

# ── HackerRank ────────────────────────────────────────────────────────────────
def fetch_hackerrank(username):
    if not username: return None
    try:
        r = requests.get(
            f'https://www.hackerrank.com/rest/hackers/{username}/badges',
            headers=HEADERS, timeout=10)
        badges = r.json().get('models', [])
        total_solved = sum(b.get('solved', 0) for b in badges)
        return {
            'solved': total_solved, 'rating': 0, 'rank': 0,
            'badges': len(badges), 'streak': 0,
            'extra': {'badge_count': len(badges)}
        }
    except Exception as e:
        print(f'  [HackerRank] {username}: {e}')
        return None

# ── Score Formula ─────────────────────────────────────────────────────────────
WEIGHTS = {
    'leetcode':   {'solved': 10, 'rating': 1},
    'codeforces': {'solved': 8,  'rating': 0.5},
    'codechef':   {'solved': 8,  'rating': 0.5},
    'hackerrank': {'solved': 5,  'rating': 0.1},
    'skillrack':  {'solved': 3,  'rating': 0.01},
}

def compute_score(stats_list):
    total = 0
    for s in stats_list:
        w = WEIGHTS.get(s['platform'], {'solved': 5, 'rating': 0.5})
        total += s['solved'] * w['solved'] + s['rating'] * w['rating']
    return round(total)

# ── Main Sync ─────────────────────────────────────────────────────────────────
def sync_student(student, platforms=None):
    sid  = student['id']
    name = student['name']
    print(f'\n🔄  {name} ({student["roll_number"]})')

    fetchers = [
        ('leetcode',   student.get('leetcode_un'),   fetch_leetcode),
        ('codeforces', student.get('codeforces_un'), fetch_codeforces),
        ('codechef',   student.get('codechef_un'),   fetch_codechef),
        ('hackerrank', student.get('hackerrank_un'), fetch_hackerrank),
    ]

    db     = get_db()
    cursor = db.cursor()
    rows   = []

    for plat, uname, fn in fetchers:
        if platforms and plat not in platforms: continue
        data = fn(uname)
        if data:
            upsert_stats(cursor, sid, plat,
                         data['solved'], data['rating'], data['rank'],
                         data['badges'], data['streak'], data['extra'])
            rows.append({'platform': plat, **data})
            print(f'  ✅ {plat}: solved={data["solved"]}, rating={data["rating"]}')
        else:
            print(f'  ⚠️  {plat}: no data')
        time.sleep(0.8)

    # Update leaderboard snapshot
    score = compute_score(rows)
    today = date.today().isoformat()
    cursor.execute("""
        INSERT INTO leaderboard_snapshots (student_id, total_score, snapshot_date)
        VALUES (%s,%s,%s)
        ON DUPLICATE KEY UPDATE total_score=VALUES(total_score)
    """, (sid, score, today))

    db.commit()
    cursor.close()
    db.close()
    print(f'  🏆 Total score: {score}')
    return score

def sync_all(roll=None, platforms=None):
    db     = get_db()
    cursor = db.cursor(dictionary=True)
    query  = 'SELECT * FROM students'
    params = ()
    if roll:
        query  += ' WHERE roll_number = %s'
        params = (roll,)
    cursor.execute(query, params)
    students = cursor.fetchall()
    cursor.close()
    db.close()

    print(f'\n🚀  Syncing {len(students)} student(s)…')
    for s in students:
        try:
            sync_student(s, platforms)
        except Exception as e:
            print(f'❌  Failed {s["name"]}: {e}')
        time.sleep(1)
    print('\n🎉  Done!')

# ── CLI ───────────────────────────────────────────────────────────────────────
if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Student Coding Tracker — Data Fetcher')
    parser.add_argument('--roll',     help='Only sync this roll number')
    parser.add_argument('--platform', nargs='+',
                        choices=['leetcode','codeforces','codechef','hackerrank'],
                        help='Only sync these platforms')
    args = parser.parse_args()
    sync_all(roll=args.roll, platforms=args.platform)
