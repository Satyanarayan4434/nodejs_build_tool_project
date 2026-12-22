INSERT IGNORE INTO employees
  (first_name, last_name, email, department, role, salary, hire_date, status)
VALUES
  ('Aarav', 'Mehta', 'aarav.mehta@example.com', 'Engineering', 'Backend Engineer', 95000.00, '2024-02-12', 'Active'),
  ('Priya', 'Nair', 'priya.nair@example.com', 'Product', 'Product Manager', 112000.00, '2023-08-01', 'Active'),
  ('Rohan', 'Kapoor', 'rohan.kapoor@example.com', 'Operations', 'DevOps Engineer', 98000.00, '2024-06-15', 'Active'),
  ('Neha', 'Sharma', 'neha.sharma@example.com', 'Human Resources', 'HR Specialist', 68000.00, '2022-11-20', 'Inactive');
