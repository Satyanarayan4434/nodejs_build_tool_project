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

  const { database, ...connConfig } = config.db;
  const conn = await mysql.createConnection({
    ...connConfig,
    multipleStatements: true,
  });

  try {
    try {
      await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\``);
    } catch (err) {
      // Least-privilege DB users in Docker/K8s may lack CREATE DATABASE permission.
      if (err.code !== 'ER_DBACCESS_DENIED_ERROR' && err.code !== 'ER_SPECIFIC_ACCESS_DENIED_ERROR') {
        throw err;
      }
    }
    await conn.query(`USE \`${database}\``);

    const schemaSql = fs.readFileSync(path.resolve(__dirname, '..', 'db', 'schema.sql'), 'utf8');
    await conn.query(schemaSql);
    console.log(`Applied schema to "${database}".`);

    if (withSeed) {
      const seedSql = fs.readFileSync(path.resolve(__dirname, '..', 'db', 'seed.sql'), 'utf8');
      await conn.query(seedSql);
      console.log(`Applied seed data to "${database}".`);
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
