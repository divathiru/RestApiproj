const request = require('supertest');
const app = require('../server');

describe('TaskFlow REST API', () => {
  test('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('GET /api/tasks starts empty', async () => {
    const res = await request(app).get('/api/tasks');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('POST /api/tasks creates a task', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'Finish CI/CD pipeline', priority: 'high' });
    expect(res.statusCode).toBe(201);
    expect(res.body.title).toBe('Finish CI/CD pipeline');
    expect(res.body.id).toBeDefined();
  });

  test('POST /api/tasks without title returns 400', async () => {
    const res = await request(app).post('/api/tasks').send({});
    expect(res.statusCode).toBe(400);
  });

  test('GET /api/tasks/:id returns 404 for missing task', async () => {
    const res = await request(app).get('/api/tasks/99999');
    expect(res.statusCode).toBe(404);
  });

  test('full CRUD lifecycle', async () => {
    const create = await request(app)
      .post('/api/tasks')
      .send({ title: 'Deploy to minikube' });
    const id = create.body.id;

    const get = await request(app).get(`/api/tasks/${id}`);
    expect(get.statusCode).toBe(200);

    const update = await request(app)
      .put(`/api/tasks/${id}`)
      .send({ status: 'done' });
    expect(update.statusCode).toBe(200);
    expect(update.body.status).toBe('done');

    const del = await request(app).delete(`/api/tasks/${id}`);
    expect(del.statusCode).toBe(204);

    const getAfterDelete = await request(app).get(`/api/tasks/${id}`);
    expect(getAfterDelete.statusCode).toBe(404);
  });
});
