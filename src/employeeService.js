const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ALLOWED_STATUSES = new Set(['Active', 'Inactive']);

class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function parseId(raw) {
  const str = String(raw ?? '').trim();
  if (!/^\d+$/.test(str)) {
    throw new AppError(400, 'Employee ID must be a positive integer.');
  }
  const id = Number(str);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError(400, 'Employee ID must be a positive integer.');
  }
  return id;
}

function isRealDate(value) {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function requireText(payload, field, label, maxLen, errors) {
  const raw = payload[field];
  if (typeof raw !== 'string' || !raw.trim()) {
    errors[field] = `${label} is required.`;
    return '';
  }
  const trimmed = raw.trim();
  if (trimmed.length > maxLen) {
    errors[field] = `${label} must be at most ${maxLen} characters.`;
  }
  return trimmed;
}

function validateEmployeeInput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError(400, 'Request body must be a JSON object.');
  }

  const errors = {};
  const first_name = requireText(payload, 'first_name', 'First name', 60, errors);
  const last_name = requireText(payload, 'last_name', 'Last name', 60, errors);
  const email = requireText(payload, 'email', 'Email', 150, errors).toLowerCase();
  if (email && !errors.email && !EMAIL_RE.test(email)) {
    errors.email = 'Email format is invalid.';
  }

  const department = requireText(payload, 'department', 'Department', 80, errors);
  const role = requireText(payload, 'role', 'Role', 80, errors);

  const rawSalary = payload.salary;
  const salaryNum = typeof rawSalary === 'number'
    ? rawSalary
    : typeof rawSalary === 'string' && rawSalary.trim() !== ''
      ? Number(rawSalary)
      : NaN;
  if (!Number.isFinite(salaryNum) || salaryNum < 0 || salaryNum > 999999999.99) {
    errors.salary = 'Salary must be a number between 0 and 999999999.99.';
  }
  const salary = Number.isFinite(salaryNum) ? Math.round(salaryNum * 100) / 100 : 0;

  const hire_date = typeof payload.hire_date === 'string' ? payload.hire_date.trim() : '';
  if (!isRealDate(hire_date)) {
    errors.hire_date = 'Hire date must be a valid YYYY-MM-DD date.';
  }

  const status = payload.status === undefined || payload.status === ''
    ? 'Active'
    : typeof payload.status === 'string'
      ? payload.status.trim()
      : '';
  if (!ALLOWED_STATUSES.has(status)) {
    errors.status = 'Status must be Active or Inactive.';
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError(400, 'Validation failed.', errors);
  }

  return { first_name, last_name, email, department, role, salary, hire_date, status };
}

function normalizeListFilters(query = {}) {
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
  const status = typeof query.status === 'string' ? query.status.trim() : '';
  if (status && !ALLOWED_STATUSES.has(status)) {
    throw new AppError(400, 'Status filter must be Active or Inactive.');
  }
  return { q, status };
}

function createEmployeeService(repo) {
  async function listEmployees(query) {
    return repo.findAll(normalizeListFilters(query));
  }

  async function getEmployee(rawId) {
    const id = parseId(rawId);
    const employee = await repo.findById(id);
    if (!employee) throw new AppError(404, 'Employee not found.');
    return employee;
  }

  async function createEmployee(payload) {
    const data = validateEmployeeInput(payload);
    try {
      return await repo.create(data);
    } catch (err) {
      if (err && err.code === 'ER_DUP_ENTRY') {
        throw new AppError(409, 'An employee with this email already exists.');
      }
      throw err;
    }
  }

  async function updateEmployee(rawId, payload) {
    const id = parseId(rawId);
    const data = validateEmployeeInput(payload);
    try {
      const updated = await repo.update(id, data);
      if (!updated) throw new AppError(404, 'Employee not found.');
      return updated;
    } catch (err) {
      if (err && err.code === 'ER_DUP_ENTRY') {
        throw new AppError(409, 'An employee with this email already exists.');
      }
      throw err;
    }
  }

  async function deleteEmployee(rawId) {
    const id = parseId(rawId);
    const deleted = await repo.remove(id);
    if (!deleted) throw new AppError(404, 'Employee not found.');
  }

  return {
    listEmployees,
    getEmployee,
    createEmployee,
    updateEmployee,
    deleteEmployee,
  };
}

module.exports = {
  AppError,
  parseId,
  isRealDate,
  validateEmployeeInput,
  normalizeListFilters,
  createEmployeeService,
};
