/**
 * server.js — TaskFlow REST API
 * Simple in-memory CRUD API for tasks, built with Express.
 */
const express = require('express');

const app = express();
app.use(express.json());

// ---------------------------------------------------------
// In-memory store (resets on restart — swap for a real DB later)
// ---------------------------------------------------------
let tasks = [];
let nextId = 1;

function findTask(id) {
  return tasks.find((t) => t.id === Number(id));
}

// ---------------------------------------------------------
// Health check — used by Docker HEALTHCHECK and k8s probes
// ---------------------------------------------------------
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// ---------------------------------------------------------
// GET /api/tasks — list all tasks (optional ?status= filter)
// ---------------------------------------------------------
app.get('/api/tasks', (req, res) => {
  const { status } = req.query;
  const result = status ? tasks.filter((t) => t.status === status) : tasks;
  res.status(200).json(result);
});

// ---------------------------------------------------------
// GET /api/tasks/:id
// ---------------------------------------------------------
app.get('/api/tasks/:id', (req, res) => {
  const task = findTask(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.status(200).json(task);
});

// ---------------------------------------------------------
// POST /api/tasks
// ---------------------------------------------------------
app.post('/api/tasks', (req, res) => {
  const { title, status = 'pending', priority = 'medium' } = req.body || {};
  if (!title || typeof title !== 'string') {
    return res.status(400).json({ error: 'title is required' });
  }
  const task = {
    id: nextId++,
    title,
    status,
    priority,
    createdAt: new Date().toISOString(),
  };
  tasks.push(task);
  res.status(201).json(task);
});

// ---------------------------------------------------------
// PUT /api/tasks/:id
// ---------------------------------------------------------
app.put('/api/tasks/:id', (req, res) => {
  const task = findTask(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const { title, status, priority } = req.body || {};
  if (title !== undefined) task.title = title;
  if (status !== undefined) task.status = status;
  if (priority !== undefined) task.priority = priority;
  task.updatedAt = new Date().toISOString();

  res.status(200).json(task);
});

// ---------------------------------------------------------
// DELETE /api/tasks/:id
// ---------------------------------------------------------
app.delete('/api/tasks/:id', (req, res) => {
  const index = tasks.findIndex((t) => t.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ error: 'Task not found' });
  tasks.splice(index, 1);
  res.status(204).send();
});

// ---------------------------------------------------------
// Fallback 404
// ---------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Only start listening if this file is run directly (not when required by tests)
const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`TaskFlow API listening on port ${PORT}`);
  });
}

module.exports = app;
