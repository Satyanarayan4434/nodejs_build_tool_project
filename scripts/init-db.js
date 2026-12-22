const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const config = require('../src/config');

const DB_NAME_RE = /^[A-Za-z0-9_]+$/;
const withSeed = process.argv.includes('--seed');

async function main() {
  if (!DB_NAME_RE.test(config.db.database)) {
    throw new Error(`Invalid DB_NAME "${config.db.database}". Use letters, numbers, and underscores only.`);
  }

  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
  });

  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.database}\``);
    await conn.query(`USE \`${config.db.database}\``);

    const schemaSql = fs.readFileSync(path.resolve(__dirname, '..', 'db', 'schema.sql'), 'utf8');
    await conn.query(schemaSql);
    console.log(`Applied schema to "${config.db.database}".`);

    if (withSeed) {
      const seedSql = fs.readFileSync(path.resolve(__dirname, '..', 'db', 'seed.sql'), 'utf8');
      await conn.query(seedSql);
      console.log(`Applied seed data to "${config.db.database}".`);
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
