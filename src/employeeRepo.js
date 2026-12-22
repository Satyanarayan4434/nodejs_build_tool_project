const { pool } = require('./db');

const SELECT_FIELDS = `
  id, first_name, last_name, email, department, role, salary, hire_date, status,
  created_at, updated_at
`;

function escapeLike(term) {
  return term.replace(/[\\%_]/g, '\\$&');
}

async function findAll({ q = '', status = '' } = {}) {
  const conditions = [];
  const params = [];

  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    conditions.push(
      '(first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR department LIKE ? OR role LIKE ?)'
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS} FROM employees ${where} ORDER BY id DESC`,
    params
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS} FROM employees WHERE id = ?`,
    [id]
  );
  return rows[0] || null;
}

async function create(emp) {
  const [result] = await pool.execute(
    `INSERT INTO employees
      (first_name, last_name, email, department, role, salary, hire_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      emp.first_name,
      emp.last_name,
      emp.email,
      emp.department,
      emp.role,
      emp.salary,
      emp.hire_date,
      emp.status,
    ]
  );
  return findById(result.insertId);
}

async function update(id, emp) {
  const [result] = await pool.execute(
    `UPDATE employees
     SET first_name = ?, last_name = ?, email = ?, department = ?,
         role = ?, salary = ?, hire_date = ?, status = ?
     WHERE id = ?`,
    [
      emp.first_name,
      emp.last_name,
      emp.email,
      emp.department,
      emp.role,
      emp.salary,
      emp.hire_date,
      emp.status,
      id,
    ]
  );
  if (result.affectedRows === 0) return null;
  return findById(id);
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM employees WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

module.exports = { findAll, findById, create, update, remove, escapeLike };
