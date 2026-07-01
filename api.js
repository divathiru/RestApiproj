/**
 * api.js — In-Browser REST API Simulation
 * Simulates a full REST API with localStorage persistence.
 * Mimics fetch()-based calls with async delay for realism.
 */

const API_DELAY = 250; // ms — simulated network latency

/* -------------------------------------------------------
   In-memory store (synced to localStorage)
------------------------------------------------------- */
const DB = (() => {
  const STORE_KEY = 'taskflow_db';

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY)) || { tasks: [], nextId: 1 };
    } catch {
      return { tasks: [], nextId: 1 };
    }
  }

  function save(db) {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
  }

  return { load, save };
})();

/* -------------------------------------------------------
   Helper: delay
------------------------------------------------------- */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/* -------------------------------------------------------
   REST API Handler
------------------------------------------------------- */
const RestAPI = {
  /**
   * GET /api/tasks
   * Returns all tasks (with optional filtering)
   */
  async getTasks(params = {}) {
    await delay(API_DELAY);
    let db = DB.load();
    let tasks = [...db.tasks];

    if (params.status && params.status !== 'all') {
      tasks = tasks.filter(t => t.status === params.status);
    }
    if (params.priority && params.priority !== 'all') {
      tasks = tasks.filter(t => t.priority === params.priority);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      tasks = tasks.filter(t =>
        t.title.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q)
      );
    }

    return {
      status: 200,
      data: tasks,
      meta: { total: tasks.length, timestamp: new Date().toISOString() }
    };
  },

  /**
   * GET /api/tasks/:id
   */
  async getTask(id) {
    await delay(API_DELAY);
    const db = DB.load();
    const task = db.tasks.find(t => t.id === Number(id));
    if (!task) {
      return { status: 404, error: 'Task not found', id };
    }
    return { status: 200, data: task };
  },

  /**
   * POST /api/tasks
   */
  async createTask(body) {
    await delay(API_DELAY);
    if (!body.title || !body.title.trim()) {
      return { status: 400, error: 'Title is required' };
    }
    const db = DB.load();
    const newTask = {
      id: db.nextId++,
      title: body.title.trim(),
      description: (body.description || '').trim(),
      priority: body.priority || 'medium',
      status: body.status || 'pending',
      category: (body.category || 'General').trim(),
      dueDate: body.dueDate || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    db.tasks.unshift(newTask);
    DB.save(db);
    return { status: 201, data: newTask };
  },

  /**
   * PUT /api/tasks/:id
   */
  async updateTask(id, body) {
    await delay(API_DELAY);
    if (!body.title || !body.title.trim()) {
      return { status: 400, error: 'Title is required' };
    }
    const db = DB.load();
    const idx = db.tasks.findIndex(t => t.id === Number(id));
    if (idx === -1) {
      return { status: 404, error: 'Task not found', id };
    }
    db.tasks[idx] = {
      ...db.tasks[idx],
      title: body.title.trim(),
      description: (body.description || '').trim(),
      priority: body.priority || db.tasks[idx].priority,
      status: body.status || db.tasks[idx].status,
      category: (body.category || db.tasks[idx].category).trim(),
      dueDate: body.dueDate || db.tasks[idx].dueDate,
      updatedAt: new Date().toISOString()
    };
    DB.save(db);
    return { status: 200, data: db.tasks[idx] };
  },

  /**
   * PATCH /api/tasks/:id/status
   */
  async patchTaskStatus(id, body) {
    await delay(API_DELAY);
    const validStatuses = ['pending', 'in-progress', 'done'];
    if (!body.status || !validStatuses.includes(body.status)) {
      return { status: 400, error: `Status must be one of: ${validStatuses.join(', ')}` };
    }
    const db = DB.load();
    const idx = db.tasks.findIndex(t => t.id === Number(id));
    if (idx === -1) {
      return { status: 404, error: 'Task not found', id };
    }
    db.tasks[idx].status = body.status;
    db.tasks[idx].updatedAt = new Date().toISOString();
    DB.save(db);
    return { status: 200, data: db.tasks[idx] };
  },

  /**
   * DELETE /api/tasks/:id
   */
  async deleteTask(id) {
    await delay(API_DELAY);
    const db = DB.load();
    const idx = db.tasks.findIndex(t => t.id === Number(id));
    if (idx === -1) {
      return { status: 404, error: 'Task not found', id };
    }
    const deleted = db.tasks.splice(idx, 1)[0];
    DB.save(db);
    return { status: 200, data: { message: 'Task deleted successfully', deletedId: deleted.id, task: deleted } };
  },

  /**
   * Route dispatcher — parse URL path and call appropriate method
   * Used by the API Explorer
   */
  async dispatch(method, path, body = null) {
    const m = method.toUpperCase();
    const p = path.trim();

    // /api/tasks/:id/status
    const statusMatch = p.match(/^\/api\/tasks\/(\d+)\/status$/);
    if (statusMatch && m === 'PATCH') {
      return this.patchTaskStatus(statusMatch[1], body || {});
    }

    // /api/tasks/:id
    const idMatch = p.match(/^\/api\/tasks\/(\d+)$/);
    if (idMatch) {
      const id = idMatch[1];
      if (m === 'GET')    return this.getTask(id);
      if (m === 'PUT')    return this.updateTask(id, body || {});
      if (m === 'DELETE') return this.deleteTask(id);
    }

    // /api/tasks
    if (p === '/api/tasks') {
      if (m === 'GET')  return this.getTasks();
      if (m === 'POST') return this.createTask(body || {});
    }

    return { status: 404, error: `Endpoint not found: ${m} ${p}` };
  }
};

/* -------------------------------------------------------
   Sample Data Loader
------------------------------------------------------- */
const SAMPLE_TASKS = [
  {
    title: 'Design REST API schema',
    description: 'Define all endpoints, request/response shapes, and error codes for the TaskFlow API.',
    priority: 'high',
    status: 'done',
    category: 'Dev',
    dueDate: '2026-07-05'
  },
  {
    title: 'Build Bootstrap UI',
    description: 'Create a responsive, dark-themed Bootstrap 5 frontend with glassmorphism cards.',
    priority: 'high',
    status: 'in-progress',
    category: 'Dev',
    dueDate: '2026-07-08'
  },
  {
    title: 'Write unit tests',
    description: 'Add test coverage for all API endpoints using a testing framework.',
    priority: 'medium',
    status: 'pending',
    category: 'QA',
    dueDate: '2026-07-12'
  },
  {
    title: 'Prepare API documentation',
    description: 'Document all endpoints in the Docs section with examples and response schemas.',
    priority: 'medium',
    status: 'pending',
    category: 'Docs',
    dueDate: '2026-07-15'
  },
  {
    title: 'Deploy to production server',
    description: 'Set up CI/CD pipeline and deploy to cloud hosting.',
    priority: 'high',
    status: 'pending',
    category: 'DevOps',
    dueDate: '2026-07-20'
  },
  {
    title: 'Review security headers',
    description: 'Audit CORS, rate limiting, and authentication headers on all endpoints.',
    priority: 'medium',
    status: 'pending',
    category: 'Security',
    dueDate: '2026-07-18'
  },
  {
    title: 'Team standup meeting',
    description: 'Daily sync with the dev team at 10 AM.',
    priority: 'low',
    status: 'done',
    category: 'Meetings',
    dueDate: '2026-07-01'
  }
];

async function loadSampleData() {
  const db = DB.load();
  for (const task of SAMPLE_TASKS) {
    await RestAPI.createTask(task);
  }
}
