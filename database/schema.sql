-- ======-- ============================================================
--  STUDENT CODING TRACKER - DATABASE SCHEMA (CLEAN VERSION)
-- ============================================================

DROP DATABASE IF EXISTS student_coding_tracker;
CREATE DATABASE student_coding_tracker;
USE student_coding_tracker;

-- ── Students master table ──────────────────────────────────
CREATE TABLE students (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    roll_number     VARCHAR(20)  NOT NULL UNIQUE,
    name            VARCHAR(100) NOT NULL,
    email           VARCHAR(150),
    department      VARCHAR(50)  DEFAULT 'CSE',
    year            TINYINT      DEFAULT 2,

    leetcode_un     VARCHAR(60),
    codeforces_un   VARCHAR(60),
    codechef_un     VARCHAR(60),
    hackerrank_un   VARCHAR(60),
    skillrack_id    VARCHAR(60),

    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ── Per-platform stats ─────────────────────────────────────
CREATE TABLE coding_stats (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    student_id          INT NOT NULL,
    platform            ENUM('leetcode','codeforces','codechef','hackerrank','skillrack') NOT NULL,
    problems_solved     INT DEFAULT 0,
    contest_rating      INT DEFAULT 0,
    global_rank         INT DEFAULT 0,
    badges              INT DEFAULT 0,
    streak              INT DEFAULT 0,
    extra_data          TEXT,
    last_fetched        DATETIME DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_stats_student
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,

    CONSTRAINT uq_student_platform
    UNIQUE (student_id, platform)
);

-- ── Contest history ────────────────────────────────────────
CREATE TABLE contest_history (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    student_id      INT NOT NULL,
    platform        VARCHAR(30) NOT NULL,
    contest_name    VARCHAR(200),
    user_rank       INT,
    rating_change   INT,
    new_rating      INT,
    contest_date    DATETIME,

    CONSTRAINT fk_contest_student
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- ── Leaderboard snapshots ──────────────────────────────────
CREATE TABLE leaderboard_snapshots (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    student_id      INT NOT NULL,
    total_score     INT DEFAULT 0,
    snapshot_date   DATE NOT NULL,

    CONSTRAINT fk_leaderboard_student
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,

    CONSTRAINT uq_snap UNIQUE (student_id, snapshot_date)
);

-- ── Indexes (safe: created once only) ──────────────────────
CREATE INDEX idx_stats_student   ON coding_stats(student_id);
CREATE INDEX idx_stats_platform  ON coding_stats(platform);
CREATE INDEX idx_contest_student ON contest_history(student_id);

-- ── Sample Data ────────────────────────────────────────────
INSERT INTO students (
    roll_number, name, email, department, year,
    leetcode_un, codeforces_un, codechef_un, hackerrank_un, skillrack_id
) VALUES
('21CS001','Aarav Kumar','aarav@college.edu','CSE',3,'aarav_codes','aarav_cf','aarav_cc','aarav_hr','21CS001'),
('21CS002','Priya Nair','priya@college.edu','CSE',3,'priya_lc','priya_cf','priya_chef','priya_hr','21CS002'),
('21CS003','Rohan Mehta','rohan@college.edu','CSE',3,'rohanm','rohan_cf','rohan_cc','rohan2023','21CS003'),
('21CS004','Sneha Patel','sneha@college.edu','CSE',3,'sneha_dev','sneha_cf','snehapatel','sneha_hr','21CS004'),
('21CS005','Arjun Sharma','arjun@college.edu','CSE',3,'arjun_s','tourist','arjun_chef','arjun_hr','21CS005');