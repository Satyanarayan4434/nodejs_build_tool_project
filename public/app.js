const state = {
  employees: [],
  pendingDeleteId: null,
  toastTimer: null,
};

const els = {
  healthBadge: document.getElementById('healthBadge'),
  toast: document.getElementById('toast'),
  totalLabel: document.getElementById('totalLabel'),
  statTotal: document.getElementById('statTotal'),
  statActive: document.getElementById('statActive'),
  statDepartments: document.getElementById('statDepartments'),
  searchInput: document.getElementById('searchInput'),
  statusFilter: document.getElementById('statusFilter'),
  resetFilterBtn: document.getElementById('resetFilterBtn'),
  addBtn: document.getElementById('addBtn'),
  tbody: document.getElementById('employeeRows'),
  emptyState: document.getElementById('emptyState'),
  loadingState: document.getElementById('loadingState'),
  dialog: document.getElementById('employeeDialog'),
  dialogTitle: document.getElementById('dialogTitle'),
  closeDialogBtn: document.getElementById('closeDialogBtn'),
  cancelBtn: document.getElementById('cancelBtn'),
  form: document.getElementById('employeeForm'),
  formError: document.getElementById('formError'),
  saveBtn: document.getElementById('saveBtn'),
  employeeId: document.getElementById('employeeId'),
  firstName: document.getElementById('firstName'),
  lastName: document.getElementById('lastName'),
  email: document.getElementById('email'),
  department: document.getElementById('department'),
  role: document.getElementById('role'),
  salary: document.getElementById('salary'),
  hireDate: document.getElementById('hireDate'),
  status: document.getElementById('status'),
  deleteDialog: document.getElementById('deleteDialog'),
  deleteMessage: document.getElementById('deleteMessage'),
  closeDeleteBtn: document.getElementById('closeDeleteBtn'),
  cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
  confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),
};

const moneyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function showToast(message, kind = 'ok') {
  clearTimeout(state.toastTimer);
  els.toast.textContent = message;
  els.toast.className = `toast is-${kind}`;
  els.toast.hidden = false;
  state.toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 4000);
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const details = body.details ? ` ${Object.values(body.details).join(' ')}` : '';
    throw new Error((body.error || `Request failed (${res.status}).`) + details);
  }
  return body;
}

async function checkHealth() {
  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      els.healthBadge.textContent = 'DB connected';
      els.healthBadge.className = 'badge badge-ok';
      return;
    }
  } catch {
    // Fall through to disconnected badge.
  }
  els.healthBadge.textContent = 'DB offline';
  els.healthBadge.className = 'badge badge-error';
}

function renderStats(list) {
  const filtered = Boolean(els.searchInput.value.trim() || els.statusFilter.value);
  els.totalLabel.textContent = filtered ? 'Matching' : 'Employees';
  els.statTotal.textContent = String(list.length);
  els.statActive.textContent = String(list.filter((e) => e.status === 'Active').length);
  els.statDepartments.textContent = String(new Set(list.map((e) => e.department)).size);
}

function makeCell(text, className) {
  const td = document.createElement('td');
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

function renderTable(list) {
  els.tbody.replaceChildren();
  renderStats(list);
  els.loadingState.hidden = true;
  els.emptyState.hidden = list.length > 0;

  for (const emp of list) {
    const tr = document.createElement('tr');
    tr.append(
      makeCell(String(emp.id)),
      makeCell(`${emp.first_name} ${emp.last_name}`),
      makeCell(emp.email),
      makeCell(emp.department),
      makeCell(emp.role),
      makeCell(moneyFmt.format(Number(emp.salary)), 'num'),
      makeCell(emp.hire_date)
    );

    const statusTd = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `badge ${emp.status === 'Active' ? 'badge-ok' : 'badge-neutral'}`;
    badge.textContent = emp.status;
    statusTd.appendChild(badge);
    tr.appendChild(statusTd);

    const actionsTd = document.createElement('td');
    actionsTd.className = 'actions-col';
    const wrap = document.createElement('div');
    wrap.className = 'row-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-ghost btn-sm';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => openEditDialog(emp));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger btn-sm';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => openDeleteDialog(emp));

    wrap.append(editBtn, delBtn);
    actionsTd.appendChild(wrap);
    tr.appendChild(actionsTd);

    els.tbody.appendChild(tr);
  }
}

async function loadEmployees() {
  const params = new URLSearchParams();
  const q = els.searchInput.value.trim();
  const status = els.statusFilter.value;
  if (q) params.set('q', q);
  if (status) params.set('status', status);

  try {
    const url = params.toString() ? `/api/employees?${params}` : '/api/employees';
    const { data } = await apiFetch(url);
    state.employees = data;
    els.emptyState.textContent = 'No employees found.';
    renderTable(data);
  } catch (err) {
    els.loadingState.hidden = true;
    els.emptyState.hidden = false;
    els.emptyState.textContent = `Could not load employees: ${err.message}`;
    showToast(err.message, 'error');
  }
}

function clearFormError() {
  els.formError.textContent = '';
  els.formError.hidden = true;
}

function openAddDialog() {
  clearFormError();
  els.form.reset();
  els.employeeId.value = '';
  els.dialogTitle.textContent = 'Add Employee';
  els.hireDate.value = new Date().toISOString().slice(0, 10);
  els.status.value = 'Active';
  els.dialog.showModal();
  els.firstName.focus();
}

function openEditDialog(emp) {
  clearFormError();
  els.employeeId.value = String(emp.id);
  els.dialogTitle.textContent = `Edit Employee #${emp.id}`;
  els.firstName.value = emp.first_name;
  els.lastName.value = emp.last_name;
  els.email.value = emp.email;
  els.department.value = emp.department;
  els.role.value = emp.role;
  els.salary.value = String(emp.salary);
  els.hireDate.value = emp.hire_date;
  els.status.value = emp.status;
  els.dialog.showModal();
  els.firstName.focus();
}

function openDeleteDialog(emp) {
  state.pendingDeleteId = emp.id;
  els.deleteMessage.textContent = `Remove ${emp.first_name} ${emp.last_name} (${emp.email})? This cannot be undone.`;
  els.deleteDialog.showModal();
}

async function handleSubmit(event) {
  event.preventDefault();
  clearFormError();

  const id = els.employeeId.value;
  const payload = {
    first_name: els.firstName.value.trim(),
    last_name: els.lastName.value.trim(),
    email: els.email.value.trim(),
    department: els.department.value.trim(),
    role: els.role.value.trim(),
    salary: els.salary.value,
    hire_date: els.hireDate.value,
    status: els.status.value,
  };

  els.saveBtn.disabled = true;
  try {
    if (id) {
      await apiFetch(`/api/employees/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('Employee updated.');
    } else {
      await apiFetch('/api/employees', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('Employee added.');
    }
    els.dialog.close();
    await loadEmployees();
  } catch (err) {
    els.formError.textContent = err.message;
    els.formError.hidden = false;
  } finally {
    els.saveBtn.disabled = false;
  }
}

async function handleConfirmDelete() {
  if (!state.pendingDeleteId) return;
  els.confirmDeleteBtn.disabled = true;
  try {
    await apiFetch(`/api/employees/${encodeURIComponent(state.pendingDeleteId)}`, {
      method: 'DELETE',
    });
    els.deleteDialog.close();
    state.pendingDeleteId = null;
    showToast('Employee deleted.');
    await loadEmployees();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    els.confirmDeleteBtn.disabled = false;
  }
}

let searchDebounce;
els.searchInput.addEventListener('input', () => {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(loadEmployees, 200);
});
els.statusFilter.addEventListener('change', loadEmployees);
els.resetFilterBtn.addEventListener('click', () => {
  clearTimeout(searchDebounce);
  els.searchInput.value = '';
  els.statusFilter.value = '';
  loadEmployees();
});

els.addBtn.addEventListener('click', openAddDialog);
els.closeDialogBtn.addEventListener('click', () => els.dialog.close());
els.cancelBtn.addEventListener('click', () => els.dialog.close());
els.form.addEventListener('submit', handleSubmit);

els.closeDeleteBtn.addEventListener('click', () => els.deleteDialog.close());
els.cancelDeleteBtn.addEventListener('click', () => els.deleteDialog.close());
els.confirmDeleteBtn.addEventListener('click', handleConfirmDelete);

checkHealth();
loadEmployees();
