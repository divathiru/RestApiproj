/**
 * app.js — TaskFlow UI Controller
 * Connects the Bootstrap UI to the in-browser REST API (api.js)
 */

/* -------------------------------------------------------
   State
------------------------------------------------------- */
let currentFilter = { status: 'all', priority: 'all', search: '' };
let editingTaskId = null;
let logEntries = [];

/* -------------------------------------------------------
   DOM References
------------------------------------------------------- */
const taskContainer = document.getElementById('taskContainer');
const emptyState     = document.getElementById('emptyState');
const apiLogEl       = document.getElementById('apiLog');
const responseBoxEl  = document.getElementById('responseBox');
const responseStatusEl = document.getElementById('responseStatus');

/* -------------------------------------------------------
   Bootstrap instances
------------------------------------------------------- */
const taskModal       = new bootstrap.Modal(document.getElementById('taskModal'));
const taskDetailModal = new bootstrap.Modal(document.getElementById('taskDetailModal'));
const toastEl         = document.getElementById('toastNotif');
const toast           = new bootstrap.Toast(toastEl, { delay: 3000 });

/* -------------------------------------------------------
   Utility: Format date
------------------------------------------------------- */
function fmtDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch { return iso; }
}

function fmtTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

/* -------------------------------------------------------
   Toast notification
------------------------------------------------------- */
function showToast(msg, type = 'success') {
  const colors = {
    success: 'text-bg-success',
    danger:  'text-bg-danger',
    warning: 'text-bg-warning',
    info:    'text-bg-info'
  };
  toastEl.className = `toast align-items-center border-0 ${colors[type] || 'text-bg-success'}`;
  document.getElementById('toastMessage').textContent = msg;
  toast.show();
}

/* -------------------------------------------------------
   API Log
------------------------------------------------------- */
function logApiCall(method, path, status, duration) {
  const methodColors = {
    GET: '#4ade80', POST: '#60a5fa', PUT: '#fbbf24',
    PATCH: '#c084fc', DELETE: '#f87171'
  };
  const statusClass = status < 300 ? '#4ade80' : status < 400 ? '#fbbf24' : '#f87171';
  const time = new Date().toLocaleTimeString('en-US', { hour12: false });

  const entry = document.createElement('div');
  entry.className = 'api-log-entry';
  entry.innerHTML = `
    <span class="log-method" style="color:${methodColors[method] || '#e2e8f0'}">${method}</span>
    <span class="log-path">${path}</span>
    <span class="log-status" style="color:${statusClass}">${status}</span>
    <span class="log-time">${time} · ${duration}ms</span>
  `;

  // Remove empty placeholder
  const emptyEl = apiLogEl.querySelector('.log-empty');
  if (emptyEl) emptyEl.remove();

  apiLogEl.prepend(entry);

  // Keep only last 20
  const entries = apiLogEl.querySelectorAll('.api-log-entry');
  if (entries.length > 20) entries[entries.length - 1].remove();
}

/* -------------------------------------------------------
   Render Tasks
------------------------------------------------------- */
function getPriorityLabel(p) {
  const map = { high: '🔴 High', medium: '🟡 Medium', low: '🟢 Low' };
  return map[p] || p;
}

function renderTasks(tasks) {
  if (tasks.length === 0) {
    taskContainer.innerHTML = '';
    emptyState.classList.remove('d-none');
    return;
  }
  emptyState.classList.add('d-none');

  taskContainer.innerHTML = tasks.map((task, i) => `
    <div class="task-card priority-${task.priority} ${task.status === 'done' ? 'done-card' : ''}"
         data-id="${task.id}"
         style="animation-delay:${i * 0.05}s"
         onclick="viewTask(${task.id})">
      <div class="d-flex align-items-start justify-content-between gap-2">
        <div class="flex-grow-1 min-w-0">
          <div class="task-title text-truncate">${escapeHtml(task.title)}</div>
          ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
        </div>
        <div class="d-flex gap-2 flex-shrink-0" onclick="event.stopPropagation()">
          <!-- Toggle status -->
          <button class="btn btn-sm btn-outline-secondary py-0 px-2"
                  title="Toggle status" onclick="toggleStatus(${task.id})">
            <i class="bi ${task.status === 'done' ? 'bi-arrow-counterclockwise' : 'bi-check-lg'}"></i>
          </button>
          <!-- Edit -->
          <button class="btn btn-sm btn-outline-secondary py-0 px-2"
                  title="Edit" onclick="openEditModal(${task.id})">
            <i class="bi bi-pencil"></i>
          </button>
          <!-- Delete -->
          <button class="btn btn-sm btn-outline-danger py-0 px-2"
                  title="Delete" onclick="deleteTask(${task.id})">
            <i class="bi bi-trash3"></i>
          </button>
        </div>
      </div>
      <div class="d-flex align-items-center gap-2 mt-2 flex-wrap">
        <span class="status-badge status-${task.status}">${task.status.replace('-',' ')}</span>
        <span class="badge bg-opacity-10 text-secondary border border-secondary border-opacity-25 small">
          ${escapeHtml(task.category)}
        </span>
        ${task.dueDate ? `<span class="text-muted small ms-auto"><i class="bi bi-calendar3 me-1"></i>${task.dueDate}</span>` : ''}
        <span class="ms-auto text-muted" style="font-size:0.7rem">ID #${task.id}</span>
      </div>
    </div>
  `).join('');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

/* -------------------------------------------------------
   Update Stats
------------------------------------------------------- */
async function updateStats() {
  const res = await RestAPI.getTasks();
  const all = res.data;
  document.getElementById('statTotal').textContent   = all.length;
  document.getElementById('statDone').textContent    = all.filter(t => t.status === 'done').length;
  document.getElementById('statPending').textContent = all.filter(t => t.status === 'pending').length;
  document.getElementById('statHigh').textContent    = all.filter(t => t.priority === 'high').length;
}

/* -------------------------------------------------------
   Load & Refresh Task List
------------------------------------------------------- */
async function loadTasks() {
  const t0 = Date.now();
  const res = await RestAPI.getTasks(currentFilter);
  const duration = Date.now() - t0;
  logApiCall('GET', '/api/tasks', res.status, duration);
  renderTasks(res.data);
  updateStats();
}

/* -------------------------------------------------------
   View Task Detail
------------------------------------------------------- */
async function viewTask(id) {
  const t0 = Date.now();
  const res = await RestAPI.getTask(id);
  const duration = Date.now() - t0;
  logApiCall('GET', `/api/tasks/${id}`, res.status, duration);

  if (res.status !== 200) { showToast(res.error, 'danger'); return; }
  const t = res.data;

  document.getElementById('detailModalTitle').textContent = `Task #${t.id}`;
  document.getElementById('taskDetailBody').innerHTML = `
    <div class="mb-3">
      <h5 class="fw-700">${escapeHtml(t.title)}</h5>
      <p class="text-muted">${escapeHtml(t.description || 'No description')}</p>
    </div>
    <div class="row g-2 mb-3">
      <div class="col-6">
        <div class="glass-card p-3 rounded-3 text-center">
          <div class="text-muted small mb-1">Status</div>
          <span class="status-badge status-${t.status}">${t.status.replace('-',' ')}</span>
        </div>
      </div>
      <div class="col-6">
        <div class="glass-card p-3 rounded-3 text-center">
          <div class="text-muted small mb-1">Priority</div>
          <strong>${getPriorityLabel(t.priority)}</strong>
        </div>
      </div>
      <div class="col-6">
        <div class="glass-card p-3 rounded-3 text-center">
          <div class="text-muted small mb-1">Category</div>
          <strong>${escapeHtml(t.category)}</strong>
        </div>
      </div>
      <div class="col-6">
        <div class="glass-card p-3 rounded-3 text-center">
          <div class="text-muted small mb-1">Due Date</div>
          <strong>${t.dueDate || '—'}</strong>
        </div>
      </div>
    </div>
    <div class="glass-card p-3 rounded-3">
      <div class="d-flex justify-content-between small text-muted">
        <span><i class="bi bi-calendar-plus me-1"></i>Created: ${fmtDate(t.createdAt)} ${fmtTime(t.createdAt)}</span>
        <span><i class="bi bi-calendar-check me-1"></i>Updated: ${fmtDate(t.updatedAt)}</span>
      </div>
    </div>
    <div class="mt-3 p-3 rounded-3" style="background:rgba(0,0,0,0.3)">
      <div class="text-muted small fw-600 mb-1">RAW JSON RESPONSE</div>
      <pre class="mb-0 small text-success" style="white-space:pre-wrap">${JSON.stringify(t, null, 2)}</pre>
    </div>
  `;

  document.getElementById('editFromDetail').onclick = () => {
    taskDetailModal.hide();
    setTimeout(() => openEditModal(id), 350);
  };

  taskDetailModal.show();
}

/* -------------------------------------------------------
   Toggle Task Status (PATCH)
------------------------------------------------------- */
async function toggleStatus(id) {
  const t0 = Date.now();
  const taskRes = await RestAPI.getTask(id);
  const task = taskRes.data;
  const nextStatus = task.status === 'done' ? 'pending'
    : task.status === 'pending' ? 'in-progress' : 'done';

  const res = await RestAPI.patchTaskStatus(id, { status: nextStatus });
  const duration = Date.now() - t0;
  logApiCall('PATCH', `/api/tasks/${id}/status`, res.status, duration);

  if (res.status === 200) {
    showToast(`Task marked as "${nextStatus.replace('-',' ')}"`, 'info');
    loadTasks();
  } else {
    showToast(res.error, 'danger');
  }
}

/* -------------------------------------------------------
   Delete Task (DELETE)
------------------------------------------------------- */
async function deleteTask(id) {
  if (!confirm('Delete this task? This cannot be undone.')) return;
  const t0 = Date.now();
  const res = await RestAPI.deleteTask(id);
  const duration = Date.now() - t0;
  logApiCall('DELETE', `/api/tasks/${id}`, res.status, duration);

  if (res.status === 200) {
    showToast('Task deleted', 'danger');
    loadTasks();
  } else {
    showToast(res.error, 'danger');
  }
}

/* -------------------------------------------------------
   Open Create Modal
------------------------------------------------------- */
function openCreateModal() {
  editingTaskId = null;
  document.getElementById('taskModalLabel').innerHTML = '<i class="bi bi-plus-circle me-2 text-accent"></i>New Task';
  document.getElementById('taskForm').reset();
  document.getElementById('taskId').value = '';
  taskModal.show();
}

/* -------------------------------------------------------
   Open Edit Modal (GET + populate)
------------------------------------------------------- */
async function openEditModal(id) {
  const t0 = Date.now();
  const res = await RestAPI.getTask(id);
  const duration = Date.now() - t0;
  logApiCall('GET', `/api/tasks/${id}`, res.status, duration);

  if (res.status !== 200) { showToast(res.error, 'danger'); return; }

  editingTaskId = id;
  const t = res.data;
  document.getElementById('taskModalLabel').innerHTML = `<i class="bi bi-pencil me-2 text-accent"></i>Edit Task #${id}`;
  document.getElementById('taskId').value       = t.id;
  document.getElementById('taskTitle').value    = t.title;
  document.getElementById('taskDesc').value     = t.description || '';
  document.getElementById('taskPriority').value = t.priority;
  document.getElementById('taskStatus').value   = t.status;
  document.getElementById('taskCategory').value = t.category;
  document.getElementById('taskDueDate').value  = t.dueDate || '';
  taskModal.show();
}

/* -------------------------------------------------------
   Save Task (POST or PUT)
------------------------------------------------------- */
document.getElementById('saveTaskBtn').addEventListener('click', async () => {
  const form = document.getElementById('taskForm');
  if (!form.checkValidity()) {
    form.classList.add('was-validated');
    return;
  }
  form.classList.remove('was-validated');

  const body = {
    title:       document.getElementById('taskTitle').value,
    description: document.getElementById('taskDesc').value,
    priority:    document.getElementById('taskPriority').value,
    status:      document.getElementById('taskStatus').value,
    category:    document.getElementById('taskCategory').value,
    dueDate:     document.getElementById('taskDueDate').value || null
  };

  const t0 = Date.now();
  let res;

  if (editingTaskId) {
    res = await RestAPI.updateTask(editingTaskId, body);
    logApiCall('PUT', `/api/tasks/${editingTaskId}`, res.status, Date.now() - t0);
  } else {
    res = await RestAPI.createTask(body);
    logApiCall('POST', '/api/tasks', res.status, Date.now() - t0);
  }

  if (res.status === 200 || res.status === 201) {
    taskModal.hide();
    showToast(editingTaskId ? 'Task updated!' : 'Task created!', 'success');
    editingTaskId = null;
    loadTasks();
  } else {
    showToast(res.error || 'Something went wrong', 'danger');
  }
});

/* -------------------------------------------------------
   Filters & Search
------------------------------------------------------- */
document.getElementById('filterStatus').addEventListener('change', e => {
  currentFilter.status = e.target.value;
  loadTasks();
});
document.getElementById('filterPriority').addEventListener('change', e => {
  currentFilter.priority = e.target.value;
  loadTasks();
});

let searchDebounce;
document.getElementById('searchInput').addEventListener('input', e => {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => {
    currentFilter.search = e.target.value;
    loadTasks();
  }, 300);
});

/* -------------------------------------------------------
   Quick Actions
------------------------------------------------------- */
document.getElementById('loadSampleBtn').addEventListener('click', async () => {
  const btn = document.getElementById('loadSampleBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Loading…';
  await loadSampleData();
  btn.disabled = false;
  btn.innerHTML = '<i class="bi bi-cloud-download me-2"></i>Load Sample Data';
  showToast('Sample tasks loaded!', 'success');
  loadTasks();
});

document.getElementById('exportBtn').addEventListener('click', async () => {
  const res = await RestAPI.getTasks();
  const json = JSON.stringify(res.data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'tasks.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Exported tasks.json!', 'info');
});

document.getElementById('clearAllBtn').addEventListener('click', async () => {
  if (!confirm('Delete ALL tasks? This cannot be undone!')) return;
  localStorage.removeItem('taskflow_db');
  showToast('All tasks cleared!', 'warning');
  loadTasks();
});

document.getElementById('clearLogBtn').addEventListener('click', () => {
  apiLogEl.innerHTML = `<div class="log-empty text-muted small text-center py-3">
    <i class="bi bi-broadcast d-block fs-4 mb-2"></i>API calls will appear here…
  </div>`;
});

/* -------------------------------------------------------
   Add Task Button (navbar)
------------------------------------------------------- */
document.getElementById('addTaskBtn').addEventListener('click', () => {
  openCreateModal();
});

// Also reset modal when opened via data-bs-toggle
document.getElementById('taskModal').addEventListener('show.bs.modal', () => {
  if (!editingTaskId) {
    document.getElementById('taskForm').classList.remove('was-validated');
  }
});

/* -------------------------------------------------------
   API Explorer
------------------------------------------------------- */
document.querySelectorAll('.endpoint-item').forEach(item => {
  item.addEventListener('click', () => {
    // Set active
    document.querySelectorAll('.endpoint-item').forEach(el => el.classList.remove('active'));
    item.classList.add('active');

    const method = item.dataset.method;
    const path   = item.dataset.path;
    const body   = item.dataset.body;

    document.getElementById('explorerMethod').value = method;
    document.getElementById('explorerUrl').value    = path;
    document.getElementById('explorerBody').value   = body
      ? JSON.stringify(JSON.parse(body), null, 2) : '';

    // Show/hide body
    document.getElementById('bodySection').style.display =
      ['POST','PUT','PATCH'].includes(method) ? 'block' : 'none';
  });
});

document.getElementById('explorerMethod').addEventListener('change', () => {
  const m = document.getElementById('explorerMethod').value;
  document.getElementById('bodySection').style.display =
    ['POST','PUT','PATCH'].includes(m) ? 'block' : 'none';
});

document.getElementById('sendRequestBtn').addEventListener('click', async () => {
  const method = document.getElementById('explorerMethod').value;
  const path   = document.getElementById('explorerUrl').value;
  const rawBody = document.getElementById('explorerBody').value;

  let body = null;
  if (rawBody.trim()) {
    try {
      body = JSON.parse(rawBody);
    } catch {
      showToast('Invalid JSON in request body', 'danger');
      return;
    }
  }

  const btn = document.getElementById('sendRequestBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>';

  const t0 = Date.now();
  const res = await RestAPI.dispatch(method, path, body);
  const duration = Date.now() - t0;

  btn.disabled = false;
  btn.innerHTML = '<i class="bi bi-send me-1"></i>Send';

  // Show response
  const payload = res.data || res;
  responseBoxEl.textContent = JSON.stringify(payload, null, 2);

  const statusClass = res.status < 300 ? 'bg-success' : res.status < 400 ? 'bg-warning' : 'bg-danger';
  responseStatusEl.className = `badge ${statusClass}`;
  responseStatusEl.textContent = `${res.status} · ${duration}ms`;

  logApiCall(method, path, res.status, duration);

  // If mutating, reload tasks
  if (['POST','PUT','PATCH','DELETE'].includes(method) && res.status < 300) {
    loadTasks();
  }
});

// Default body section visibility
document.getElementById('bodySection').style.display = 'none';

/* -------------------------------------------------------
   Expose globals for inline onclick handlers
------------------------------------------------------- */
window.viewTask      = viewTask;
window.openEditModal = openEditModal;
window.toggleStatus  = toggleStatus;
window.deleteTask    = deleteTask;

/* -------------------------------------------------------
   Init
------------------------------------------------------- */
(async function init() {
  await loadTasks();
})();
