const config = require('./config');
const { checkConnection, closePool } = require('./db');
const { createApp } = require('./app');

const app = createApp();

async function start() {
  try {
    await checkConnection();
    console.log(`Connected to MySQL database "${config.db.database}" at ${config.db.host}:${config.db.port}`);
  } catch (err) {
    console.error(`Warning: MySQL not reachable yet (${err.message}). /api/readyz will report 503 until connected.`);
  }

  const server = app.listen(config.port, () => {
    console.log(`Employee Management app listening on http://localhost:${config.port}`);
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);
    // Ensure K8s rolling updates exit even if a client holds a socket open.
    const forceTimer = setTimeout(() => process.exit(1), 10_000);
    forceTimer.unref();
    server.close(async () => {
      try {
        await closePool();
      } finally {
        process.exit(0);
      }
    });
    if (typeof server.closeIdleConnections === 'function') {
      server.closeIdleConnections();
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
