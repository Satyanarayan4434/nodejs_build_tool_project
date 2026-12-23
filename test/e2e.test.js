const test = require('node:test');
const assert = require('node:assert/strict');

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, body };
}

test('liveness, readiness, and health endpoints work with security headers', async () => {
  const live = await request('/api/healthz');
  assert.equal(live.status, 200);
  assert.deepEqual(live.body, { status: 'ok' });

  const ready = await request('/api/readyz');
  assert.equal(ready.status, 200);
  assert.deepEqual(ready.body, { status: 'ok', db: 'connected' });

  const { status, headers, body } = await request('/api/health');
  assert.equal(status, 200);
  assert.deepEqual(body, { status: 'ok', db: 'connected' });
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.equal(headers.get('x-powered-by'), null);
});

test('serves HTML frontend at root', async () => {
  const res = await fetch(`${BASE_URL}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Employee Directory/);
});

test('full CRUD lifecycle, validation, duplicate email, SQLi safety, and cleanup', async () => {
  const email = `e2e.${Date.now()}@example.com`;
  const payload = {
    first_name: 'Kiran',
    last_name: 'Desai',
    email,
    department: 'Quality Assurance',
    role: 'QA Engineer',
    salary: 82500.5,
    hire_date: '2025-03-10',
    status: 'Active',
  };

  // Create
  const created = await request('/api/employees', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  assert.equal(created.status, 201);
  const id = created.body.data.id;
  assert.ok(Number.isInteger(id) && id > 0);
  assert.equal(created.body.data.salary, 82500.5);
  assert.equal(created.body.data.hire_date, '2025-03-10');

  try {
    // Duplicate email -> 409
    const dup = await request('/api/employees', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    assert.equal(dup.status, 409);

    // Invalid body -> 400
    const bad = await request('/api/employees', {
      method: 'POST',
      body: JSON.stringify({ first_name: '' }),
    });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.details);

    // Malformed JSON -> 400
    const rawBadJson = await fetch(`${BASE_URL}/api/employees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(rawBadJson.status, 400);

    // Read by ID
    const fetched = await request(`/api/employees/${id}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data.email, email);

    // Search + status filter
    const filtered = await request(`/api/employees?q=${encodeURIComponent(email)}&status=Active`);
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.length, 1);
    assert.equal(filtered.body.data[0].id, id);

    // SQL injection payload treated as literal text
    const sqli = await request(`/api/employees?q=${encodeURIComponent("' OR 1=1 --")}`);
    assert.equal(sqli.status, 200);
    assert.equal(sqli.body.data.length, 0);

    // Update
    const updated = await request(`/api/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, role: 'Lead QA Engineer', status: 'Inactive' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.role, 'Lead QA Engineer');
    assert.equal(updated.body.data.status, 'Inactive');

    // Invalid ID & missing ID & unknown API route
    assert.equal((await request('/api/employees/not-a-number')).status, 400);
    assert.equal((await request('/api/employees/99999999')).status, 404);
    assert.equal((await request('/api/does-not-exist')).status, 404);
  } finally {
    // Cleanup created test row
    const deleted = await request(`/api/employees/${id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
  }

  // Confirm deleted
  assert.equal((await request(`/api/employees/${id}`)).status, 404);
});
