// db.js – MySQL connection pool
require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host:               process.env.DB_HOST     || 'localhost',
  port:               process.env.DB_PORT     || 3306,
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || 'pass123',
  database:           process.env.DB_NAME     || 'student_coding_tracker',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
});

// Quick connectivity test on startup
pool.getConnection()
  .then(conn => { console.log('✅  MySQL connected'); conn.release(); })
  .catch(err  => { console.error('❌  MySQL connection failed:', err.message); });

module.exports = pool;
