#!/usr/bin/env python3
"""
import_csv.py — Bulk import students from a CSV file into the database.

Usage:
    python import_csv.py --file students_template.csv
    python import_csv.py --file students_template.csv --fetch   # also fetch data immediately
    python import_csv.py --file students_template.csv --dry-run # preview without inserting
"""

import os, sys, csv, argparse, time
import mysql.connector
from pathlib import Path

DB_CONFIG = {
    'host':     os.getenv('DB_HOST', 'localhost'),
    'user':     os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', 'pass123'),
    'database': os.getenv('DB_NAME', 'student_coding_tracker'),
    'port':     int(os.getenv('DB_PORT', 3306)),
}

REQUIRED_COLS = {'roll_number', 'name'}
ALL_COLS = [
    'roll_number', 'name', 'email', 'department', 'year',
    'leetcode_un', 'codeforces_un', 'codechef_un', 'hackerrank_un', 'skillrack_id'
]

def validate_csv(rows):
    errors = []
    seen_rolls = set()
    for i, row in enumerate(rows, 2):
        for col in REQUIRED_COLS:
            if not row.get(col, '').strip():
                errors.append(f"  Row {i}: missing '{col}'")
        roll = row.get('roll_number', '').strip()
        if roll in seen_rolls:
            errors.append(f"  Row {i}: duplicate roll_number '{roll}'")
        seen_rolls.add(roll)
        year = row.get('year', '').strip()
        if year and not year.isdigit():
            errors.append(f"  Row {i}: 'year' must be a number, got '{year}'")
    return errors

def import_rows(rows, dry_run=False):
    if dry_run:
        print("\n📋 DRY RUN — nothing will be inserted:\n")
        for r in rows:
            print(f"  {r['roll_number']:12s} | {r['name']:25s} | {r.get('department','CSE'):6s} | "
                  f"LC={r.get('leetcode_un','-'):15s} CF={r.get('codeforces_un','-')}")
        return len(rows), 0

    db = mysql.connector.connect(**DB_CONFIG)
    cursor = db.cursor()

    inserted = skipped = 0
    for row in rows:
        try:
            cursor.execute("""
                INSERT INTO students
                  (roll_number, name, email, department, year,
                   leetcode_un, codeforces_un, codechef_un, hackerrank_un, skillrack_id)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                ON DUPLICATE KEY UPDATE
                  name          = VALUES(name),
                  email         = VALUES(email),
                  department    = VALUES(department),
                  year          = VALUES(year),
                  leetcode_un   = VALUES(leetcode_un),
                  codeforces_un = VALUES(codeforces_un),
                  codechef_un   = VALUES(codechef_un),
                  hackerrank_un = VALUES(hackerrank_un),
                  skillrack_id  = VALUES(skillrack_id)
            """, (
                row['roll_number'].strip(),
                row['name'].strip(),
                row.get('email', '').strip() or None,
                row.get('department', 'CSE').strip() or 'CSE',
                int(row.get('year', 2) or 2),
                row.get('leetcode_un', '').strip()   or None,
                row.get('codeforces_un', '').strip() or None,
                row.get('codechef_un', '').strip()   or None,
                row.get('hackerrank_un', '').strip()  or None,
                row.get('skillrack_id', '').strip()   or None,
            ))
            if cursor.rowcount == 1:
                inserted += 1
                print(f"  ✅ Inserted: {row['roll_number']} — {row['name']}")
            else:
                skipped += 1
                print(f"  ⟳  Updated:  {row['roll_number']} — {row['name']}")
        except Exception as e:
            print(f"  ❌ Error ({row.get('roll_number','?')}): {e}")

    db.commit()
    cursor.close()
    db.close()
    return inserted, skipped

def main():
    parser = argparse.ArgumentParser(description='Bulk import students from CSV')
    parser.add_argument('--file',    required=True, help='Path to CSV file')
    parser.add_argument('--fetch',   action='store_true', help='Fetch platform data after import')
    parser.add_argument('--dry-run', action='store_true', help='Preview without inserting')
    args = parser.parse_args()

    path = Path(args.file)
    if not path.exists():
        print(f"❌ File not found: {args.file}")
        sys.exit(1)

    with open(path, newline='', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    print(f"\n📂 Loaded {len(rows)} rows from {path.name}")

    # Validate
    errors = validate_csv(rows)
    if errors:
        print(f"\n❌ Validation errors found:\n" + '\n'.join(errors))
        sys.exit(1)
    print("✅ Validation passed\n")

    inserted, skipped = import_rows(rows, dry_run=args.dry_run)

    if not args.dry_run:
        print(f"\n🎉 Done! Inserted: {inserted}, Updated: {skipped}")

        if args.fetch:
            print("\n🔄 Starting data fetch for all imported students...")
            # Import and run the fetcher
            sys.path.insert(0, str(Path(__file__).parent))
            from fetch_all import sync_all
            sync_all()

if __name__ == '__main__':
    main()
