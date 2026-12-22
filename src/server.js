const config = require('./config');
const { checkConnection, closePool } = require('./db');
const { createApp } = require('./app');

const app = createApp();

async function start() {
  try {
    await checkConnection();
    console.log(`Connected to MySQL database "${config.db.database}" at ${config.db.host}:${config.db.port}`);
  } catch (err) {
    console.error(`Warning: MySQL not reachable yet (${err.message}). /api/health will report 503 until connected.`);
  }

  const server = app.listen(config.port, () => {
    console.log(`Employee Management app listening on http://localhost:${config.port}`);
  });

  const shutdown = () => {
    console.log('Shutting down gracefully...');
    server.close(async () => {
      try {
        await closePool();
      } finally {
        process.exit(0);
      }
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
