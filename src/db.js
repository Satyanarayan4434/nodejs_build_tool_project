const mysql = require('mysql2/promise');
const config = require('./config');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  // Return DATE as YYYY-MM-DD and DECIMAL as JS numbers to avoid timezone shifts.
  dateStrings: true,
  decimalNumbers: true,
});

async function checkConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

async function closePool() {
  await pool.end();
}

module.exports = { pool, checkConnection, closePool };
