const fs = require('node:fs');
const path = require('node:path');

// Load local .env if present; existing env vars (e.g., Docker/CI/K8s) always take precedence.
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const port = Number(process.env.PORT || 3000);
const dbPort = Number(process.env.DB_PORT || 3306);
const toBool = (val) => val === 'true' || val === '1';

const db = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number.isInteger(dbPort) && dbPort > 0 ? dbPort : 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'employee_db',
};
if (toBool(process.env.DB_SSL)) {
  db.ssl = { rejectUnauthorized: true };
}
if (toBool(process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL)) {
  db.allowPublicKeyRetrieval = true;
}

module.exports = {
  port: Number.isInteger(port) && port > 0 ? port : 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  db,
};
