const test = require('node:test');
const assert = require('node:assert/strict');
const {
  AppError,
  parseId,
  isRealDate,
  validateEmployeeInput,
  normalizeListFilters,
  createEmployeeService,
} = require('../src/employeeService');
const { escapeLike } = require('../src/employeeRepo');
const { createApp } = require('../src/app');

const validInput = {
  first_name: '  Maya  ',
  last_name: 'Lin',
  email: 'MAYA.LIN@Example.COM',
  department: 'Engineering',
  role: 'Staff Engineer',
  salary: '125000.456',
  hire_date: '2025-01-15',
  status: 'Active',
};

test('validateEmployeeInput normalizes valid payload', () => {
  const result = validateEmployeeInput(validInput);
  assert.deepEqual(result, {
    first_name: 'Maya',
    last_name: 'Lin',
    email: 'maya.lin@example.com',
    department: 'Engineering',
    role: 'Staff Engineer',
    salary: 125000.46,
    hire_date: '2025-01-15',
    status: 'Active',
  });
});

test('validateEmployeeInput rejects missing and invalid fields', () => {
  assert.throws(
    () =>
      validateEmployeeInput({
        first_name: '',
        last_name: 'Lin',
        email: 'not-an-email',
        department: '',
        role: 'Eng',
        salary: -10,
        hire_date: '2025-02-30',
        status: 'Unknown',
      }),
    (err) => {
      assert.ok(err instanceof AppError);
      assert.equal(err.status, 400);
      assert.ok(err.details.first_name);
      assert.ok(err.details.email);
      assert.ok(err.details.department);
      assert.ok(err.details.salary);
      assert.ok(err.details.hire_date);
      assert.ok(err.details.status);
      return true;
    }
  );
  assert.throws(
    () => validateEmployeeInput({ ...validInput, salary: '   ' }),
    (err) => err instanceof AppError && err.status === 400 && Boolean(err.details.salary)
  );
  assert.throws(
    () => validateEmployeeInput({ ...validInput, salary: true }),
    (err) => err instanceof AppError && err.status === 400 && Boolean(err.details.salary)
  );
  assert.throws(
    () => validateEmployeeInput({ ...validInput, status: ['Active'] }),
    (err) => err instanceof AppError && err.status === 400 && Boolean(err.details.status)
  );
});

test('parseId accepts positive integers and rejects invalid values', () => {
  assert.equal(parseId('42'), 42);
  for (const bad of ['0', '-5', '1.5', 'abc', '12abc', '']) {
    assert.throws(() => parseId(bad), (err) => err instanceof AppError && err.status === 400);
  }
});

test('isRealDate validates calendar dates', () => {
  assert.equal(isRealDate('2024-02-29'), true);
  assert.equal(isRealDate('2025-02-29'), false);
  assert.equal(isRealDate('2025-13-01'), false);
  assert.equal(isRealDate('01-01-2025'), false);
});

test('normalizeListFilters validates status filter', () => {
  assert.deepEqual(normalizeListFilters({ q: '  dev  ', status: 'Active' }), {
    q: 'dev',
    status: 'Active',
  });
  assert.throws(
    () => normalizeListFilters({ status: 'Archived' }),
    (err) => err instanceof AppError && err.status === 400
  );
});

test('escapeLike escapes SQL wildcard characters', () => {
  assert.equal(escapeLike('100%_a\\b'), '100\\%\\_a\\\\b');
});

test('service maps duplicate email and missing records to HTTP status errors', async () => {
  const dupRepo = {
    async create() {
      const err = new Error('dup');
      err.code = 'ER_DUP_ENTRY';
      throw err;
    },
    async findById() {
      return null;
    },
    async update() {
      return null;
    },
    async remove() {
      return false;
    },
    async findAll() {
      return [];
    },
  };
  const service = createEmployeeService(dupRepo);

  await assert.rejects(
    () => service.createEmployee(validInput),
    (err) => err instanceof AppError && err.status === 409
  );
  await assert.rejects(
    () => service.getEmployee(999),
    (err) => err instanceof AppError && err.status === 404
  );
  await assert.rejects(
    () => service.updateEmployee(999, validInput),
    (err) => err instanceof AppError && err.status === 404
  );
  await assert.rejects(
    () => service.deleteEmployee(999),
    (err) => err instanceof AppError && err.status === 404
  );
});

test('healthz stays 200 while readyz and health reflect DB status', async () => {
  let dbUp = false;
  const app = createApp({
    repo: { findAll: async () => [] },
    checkConnection: async () => {
      if (!dbUp) throw new Error('down');
      return true;
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const live = await fetch(`${base}/api/healthz`);
    assert.equal(live.status, 200);
    assert.deepEqual(await live.json(), { status: 'ok' });

    const readyDown = await fetch(`${base}/api/readyz`);
    assert.equal(readyDown.status, 503);
    assert.deepEqual(await readyDown.json(), { status: 'error', db: 'disconnected' });

    dbUp = true;
    const readyUp = await fetch(`${base}/api/readyz`);
    assert.equal(readyUp.status, 200);
    assert.deepEqual(await readyUp.json(), { status: 'ok', db: 'connected' });

    const healthUp = await fetch(`${base}/api/health`);
    assert.equal(healthUp.status, 200);
    assert.deepEqual(await healthUp.json(), { status: 'ok', db: 'connected' });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
