const path = require('node:path');
const express = require('express');
const defaultRepo = require('./employeeRepo');
const { checkConnection: defaultCheckConnection } = require('./db');
const { AppError, createEmployeeService } = require('./employeeService');

function createApp({
  repo = defaultRepo,
  checkConnection = defaultCheckConnection,
} = {}) {
  const app = express();
  const service = createEmployeeService(repo);

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'"
    );
    next();
  });

  app.use(express.json({ limit: '64kb' }));
  app.use(express.static(path.resolve(__dirname, '..', 'public')));

  app.get('/api/healthz', (req, res) => {
    res.json({ status: 'ok' });
  });

  const readinessHandler = async (req, res) => {
    try {
      await checkConnection();
      res.json({ status: 'ok', db: 'connected' });
    } catch {
      res.status(503).json({ status: 'error', db: 'disconnected' });
    }
  };
  app.get('/api/readyz', readinessHandler);
  app.get('/api/health', readinessHandler);

  app.get('/api/employees', async (req, res) => {
    const data = await service.listEmployees(req.query);
    res.json({ data });
  });

  app.get('/api/employees/:id', async (req, res) => {
    const data = await service.getEmployee(req.params.id);
    res.json({ data });
  });

  app.post('/api/employees', async (req, res) => {
    const data = await service.createEmployee(req.body);
    res.status(201).json({ data });
  });

  app.put('/api/employees/:id', async (req, res) => {
    const data = await service.updateEmployee(req.params.id, req.body);
    res.json({ data });
  });

  app.delete('/api/employees/:id', async (req, res) => {
    await service.deleteEmployee(req.params.id);
    res.json({ message: 'Employee deleted.' });
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use((err, req, res, next) => {
    if (err instanceof AppError) {
      const body = { error: err.message };
      if (err.details) body.details = err.details;
      return res.status(err.status).json(body);
    }
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large.' });
    }
    console.error('Unhandled error:', err && err.message ? err.message : err);
    return res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

module.exports = { createApp };
